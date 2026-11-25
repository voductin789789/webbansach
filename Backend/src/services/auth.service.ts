import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { generateToken } from '../utils/jwt';
import { HttpError } from '../utils/httpError';
import { ChangePasswordInput, RegisterInput, LoginInput, UpdateProfileInput } from '../validators/auth.validator';
import { UserRole } from '../types';

const invalidCredentials = () => new HttpError(401, 'Email hoặc mật khẩu không chính xác');
const profileFields = {
  id: true, name: true, email: true, phone: true, address: true,
  avatar: true, role: true, createdAt: true, updatedAt: true,
} as const;
const dummyHash = bcrypt.hash(randomUUID(), 12);

async function openSession(tx: Prisma.TransactionClient, userId: number, role: UserRole) {
  const id = randomUUID();
  const now = new Date();
  const { token, expiresAt } = generateToken(userId, id, role, now);
  await tx.authSession.deleteMany({ where: { userId, expiresAt: { lte: now } } });
  await tx.authSession.create({ data: { id, userId, expiresAt } });
  return token;
}

export class AuthService {
  async register(data: RegisterInput) {
    const hashedPassword = await bcrypt.hash(data.password, 12);
    try {
      return await prisma.$transaction(async tx => {
        const user = await tx.user.create({
          data: { ...data, password: hashedPassword, cart: { create: {} } },
          select: profileFields,
        });
        return { user, token: await openSession(tx, user.id, user.role) };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new HttpError(409, 'Không thể đăng ký với thông tin đã cung cấp');
      }
      throw error;
    }
  }

  async login(data: LoginInput) {
    const candidate = await prisma.user.findUnique({
      where: { email: data.email }, select: { id: true, password: true, lockedAt: true },
    });
    const matches = await bcrypt.compare(data.password, candidate?.password ?? await dummyHash);
    if (!candidate || !matches || candidate.lockedAt) throw invalidCredentials();

    return prisma.$transaction(async tx => {
      // Synchronize issuance with password changes and account locks.
      // The user lock serializes its sessions without gap locks on unrelated accounts.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${candidate.id} FOR UPDATE`;
      const current = await tx.user.findUnique({
        where: { id: candidate.id },
        select: { ...profileFields, password: true, lockedAt: true },
      });
      if (!current || current.lockedAt || current.password !== candidate.password) throw invalidCredentials();
      const { password, lockedAt, ...user } = current;
      return { user, token: await openSession(tx, user.id, user.role) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async logout(userId: number, sessionId: string) {
    await prisma.authSession.deleteMany({ where: { id: sessionId, userId } });
  }

  async changePassword(userId: number, sessionId: string, data: ChangePasswordInput) {
    const candidate = await prisma.user.findUnique({
      where: { id: userId }, select: { password: true, lockedAt: true },
    });
    if (!candidate || candidate.lockedAt || !await bcrypt.compare(data.currentPassword, candidate.password)) {
      throw new HttpError(400, 'Mật khẩu hiện tại không chính xác', 'WRONG_CURRENT_PASSWORD');
    }
    const password = await bcrypt.hash(data.newPassword, 12);
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      const session = await tx.authSession.findUnique({ where: { id: sessionId } });
      if (!session || session.expiresAt <= new Date()) throw new HttpError(401, 'Phiên không còn hiệu lực');
      const result = await tx.user.updateMany({
        where: { id: userId, password: candidate.password, lockedAt: null }, data: { password },
      });
      if (!result.count) throw new HttpError(409, 'Tài khoản vừa thay đổi. Vui lòng đăng nhập lại.');
      await tx.authSession.deleteMany({ where: { userId } });
    });
  }

  async getProfile(userId: number) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: profileFields });
    if (!user) throw new HttpError(404, 'Không tìm thấy người dùng');
    return user;
  }

  async updateProfile(userId: number, data: UpdateProfileInput) {
    return prisma.user.update({ where: { id: userId }, data, select: profileFields });
  }
}

export const authService = new AuthService();
