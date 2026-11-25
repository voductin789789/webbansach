import { createHmac, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import prisma from '../config/prisma';
import { passwordResetAdminAllowed, passwordResetSettings, requireJwtSecret } from '../config/env';
import { HttpError } from '../utils/httpError';
import { meetsAdminPasswordPolicy, type ResetPasswordInput } from '../validators/auth.validator';

const lifetimeSeconds = 15 * 60;
const fields = {
  id: true, email: true, password: true, role: true, lockedAt: true, updatedAt: true,
} as const;
type ResetAccount = NonNullable<Awaited<ReturnType<typeof findAccount>>>;

function findAccount(id: number) {
  return prisma.user.findUnique({ where: { id }, select: fields });
}

function eligible(account: ResetAccount | null): account is ResetAccount {
  return Boolean(account && !account.lockedAt
    && (account.role !== 'ADMIN' || passwordResetAdminAllowed(account.email)));
}

function sign(account: ResetAccount, expiresAt: number): string {
  // Changes to the password or account invalidate any links already issued.
  const payload = JSON.stringify(['bookstore-password-reset', account.id, account.email,
    account.role, account.password, account.updatedAt.getTime(), expiresAt]);
  return createHmac('sha256', requireJwtSecret()).update(payload).digest('base64url');
}

const currentSecond = () => Math.floor(Date.now() / 1000);
const invalidLink = () => new HttpError(400, 'Liên kết đã hết hạn hoặc không hợp lệ. Hãy yêu cầu liên kết mới.', 'INVALID_RESET_LINK');

async function deliverEmail(settings: NonNullable<ReturnType<typeof passwordResetSettings>>, email: string, token: string) {
  const link = new URL('/reset-password', settings.siteOrigin);
  link.hash = token;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: settings.from,
      to: [email],
      subject: 'Đặt lại mật khẩu BookStore',
      text: `Mở liên kết để đặt lại mật khẩu. Liên kết hết hạn sau 15 phút.\n\n${link.href}\n\nNếu bạn không gửi yêu cầu này, hãy bỏ qua email.`,
    }),
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  });
  if (response.body) await response.body.cancel();
  if (!response.ok) throw new Error('Password reset delivery failed');
}

export async function requestPasswordReset(email: string): Promise<boolean> {
  const settings = passwordResetSettings();
  if (!settings) return false;

  const account = await prisma.user.findUnique({ where: { email }, select: fields });
  if (eligible(account)) {
    const expiresAt = currentSecond() + lifetimeSeconds;
    const token = `${account.id}.${expiresAt}.${sign(account, expiresAt)}`;
    // Respond without waiting for the mail provider, including for accounts that cannot recover.
    void deliverEmail(settings, account.email, token).catch(() => console.error('[password-reset] email delivery failed'));
  }
  return true;
}

export async function resetPassword({ token, newPassword }: ResetPasswordInput): Promise<void> {
  const [rawId, rawExpiry, signature] = token.split('.');
  const id = Number(rawId);
  const expiresAt = Number(rawExpiry);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647 || expiresAt <= currentSecond()) throw invalidLink();

  function valid(account: ResetAccount | null): account is ResetAccount {
    return eligible(account) && expiresAt > currentSecond()
      && timingSafeEqual(Buffer.from(signature), Buffer.from(sign(account, expiresAt)));
  }

  const candidate = await findAccount(id);
  if (!valid(candidate)) throw invalidLink();
  if (candidate.role === 'ADMIN' && !meetsAdminPasswordPolicy(newPassword)) {
    throw new HttpError(400, 'Mật khẩu Admin cần ít nhất 16 ký tự, có chữ và số, không có khoảng trắng ở hai đầu.');
  }
  const password = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${id} FOR UPDATE`;
    const account = await tx.user.findUnique({ where: { id }, select: fields });
    if (!valid(account)) throw invalidLink();
    await tx.user.update({ where: { id }, data: { password } });
    await tx.authSession.deleteMany({ where: { userId: id } });
  });
}
