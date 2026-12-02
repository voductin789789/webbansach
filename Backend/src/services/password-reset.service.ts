import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto';

import bcrypt from 'bcrypt';
import prisma from '../config/prisma';
import { requireJwtSecret } from '../config/env';
import { HttpError } from '../utils/httpError';

import type {
  ResetPasswordInput,
  DemoResetPasswordInput,
} from '../validators/auth.validator';

const TOKEN_LIFETIME = 15 * 60;

const fields = {
  id: true,
  email: true,
  password: true,
  role: true,
  lockedAt: true,
  updatedAt: true,
} as const;

type ResetAccount = NonNullable<
  Awaited<ReturnType<typeof findAccount>>
>;

function findAccount(id: number) {
  return prisma.user.findUnique({
    where: { id },
    select: fields,
  });
}

function eligible(
  account: ResetAccount | null
): account is ResetAccount {
  return Boolean(
    account &&
    !account.lockedAt &&
    account.role === 'CUSTOMER'
  );
}

function currentSecond(): number {
  return Math.floor(Date.now() / 1000);
}

function invalidLink() {
  return new HttpError(
    400,
    'Đường dẫn đặt lại mật khẩu đã hết hạn hoặc không hợp lệ.',
    'INVALID_RESET_LINK'
  );
}

// Tạo chữ ký xác minh.
function sign(
  account: ResetAccount,
  expiresAt: number
): string {
  const payload = JSON.stringify([
    'bookstore-password-reset-v2',
    account.id,
    account.email,
    account.role,
    account.password,
    account.updatedAt.getTime(),
    expiresAt,
  ]);

  return createHmac(
    'sha256',
    requireJwtSecret()
  )
    .update(payload)
    .digest('base64url');
}

// Gửi đường dẫn khôi phục qua email.
async function sendResetEmail(
  email: string,
  token: string
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.MAIL_FROM;
  const clientUrl = process.env.CLIENT_URL;

  if (!apiKey || !sender || !clientUrl) {
    throw new HttpError(
      503,
      'Hệ thống chưa cấu hình dịch vụ gửi email.'
    );
  }

  const resetUrl = new URL(
    '/reset-password',
    clientUrl
  );

  resetUrl.hash = new URLSearchParams({
    token,
    email,
  }).toString();

  const response = await fetch(
    'https://api.resend.com/emails',
    {
      method: 'POST',

      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },

      body: JSON.stringify({
        from: sender,
        to: [email],
        subject: 'Đặt lại mật khẩu Bookstore',
        text: [
          'Bạn vừa yêu cầu đặt lại mật khẩu.',
          '',
          resetUrl.toString(),
          '',
          'Đường dẫn có hiệu lực trong 15 phút.',
          'Nếu không yêu cầu, hãy bỏ qua email này.',
        ].join('\n'),
      }),

      signal: AbortSignal.timeout(10000),
    }
  );

  if (!response.ok) {
    throw new HttpError(
      503,
      'Không thể gửi email khôi phục.'
    );
  }
}

// Gửi yêu cầu đặt lại mật khẩu.
export async function requestPasswordReset(
  email: string
): Promise<boolean> {
  const account = await prisma.user.findUnique({
    where: {
      email: email.trim().toLowerCase(),
    },
    select: fields,
  });

  // Không tiết lộ tài khoản có tồn tại hay không.
  if (!eligible(account)) {
    return true;
  }

  const expiresAt =
    currentSecond() + TOKEN_LIFETIME;

  const token = [
    account.id,
    expiresAt,
    sign(account, expiresAt),
  ].join('.');

  await sendResetEmail(
    account.email,
    token
  );

  return true;
}

// Đặt lại mật khẩu thật trong MySQL.
export async function resetPassword({
  token,
  newPassword,
}: ResetPasswordInput): Promise<void> {
  const tokenPattern =
    /^[1-9]\d{0,9}\.[1-9]\d{9,12}\.[A-Za-z0-9_-]{43}$/;

  if (!tokenPattern.test(token)) {
    throw invalidLink();
  }

  const [rawId, rawExpiry, signature] =
    token.split('.');

  const id = Number(rawId);
  const expiresAt = Number(rawExpiry);

  if (
    !Number.isInteger(id) ||
    id < 1 ||
    id > 2_147_483_647 ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= currentSecond()
  ) {
    throw invalidLink();
  }

  if ([...newPassword].length < 8) {
    throw new HttpError(
      400,
      'Mật khẩu mới cần ít nhất 8 ký tự.'
    );
  }

  if (Buffer.byteLength(newPassword, 'utf8') > 72) {
    throw new HttpError(
      400,
      'Mật khẩu tối đa 72 byte UTF-8.'
    );
  }

  function valid(
    account: ResetAccount | null
  ): account is ResetAccount {
    if (
      !eligible(account) ||
      expiresAt <= currentSecond()
    ) {
      return false;
    }

    const received = Buffer.from(signature);

    const expected = Buffer.from(
      sign(account, expiresAt)
    );

    return (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    );
  }

  const candidate = await findAccount(id);

  if (!valid(candidate)) {
    throw invalidLink();
  }

  // Mã hóa mật khẩu mới.
  const password = await bcrypt.hash(
    newPassword,
    12
  );

  await prisma.$transaction(async tx => {
    // Khóa tài khoản trong lúc cập nhật.
    await tx.$queryRaw`
      SELECT id FROM users
      WHERE id = ${id}
      FOR UPDATE
    `;

    const account = await tx.user.findUnique({
      where: { id },
      select: fields,
    });

    // Kiểm tra lại sau khi khóa tài khoản.
    if (!valid(account)) {
      throw invalidLink();
    }

    // Lưu mật khẩu thật vào database chính.
    await tx.user.update({
      where: {
        id: account.id,
      },
      data: {
        password,
      },
    });

    // Thu hồi toàn bộ phiên đăng nhập cũ.
    await tx.authSession.deleteMany({
      where: {
        userId: account.id,
      },
    });
  });
}

// Đặt lại mật khẩu trực tiếp: nhập email + mật khẩu mới là lưu vào MySQL.
export async function resetPasswordByEmail({
  email,
  newPassword,
}: DemoResetPasswordInput): Promise<void> {
  const account = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: fields,
  });

  if (!eligible(account)) {
    throw new HttpError(
      404,
      'Không tìm thấy tài khoản khách hàng với email này.',
      'ACCOUNT_NOT_FOUND'
    );
  }

  const password = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction(async tx => {
    await tx.user.update({
      where: { id: account.id },
      data: { password },
    });

    // Thu hồi toàn bộ phiên đăng nhập cũ.
    await tx.authSession.deleteMany({
      where: { userId: account.id },
    });
  });
}
