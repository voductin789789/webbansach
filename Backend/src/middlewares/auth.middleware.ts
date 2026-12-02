import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import prisma from '../config/prisma';
import { verifyToken } from '../utils/jwt';
import { sendError } from '../utils/response';

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const bearer = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '');
  if (!bearer) { sendError(res, 'Vui lòng đăng nhập để tiếp tục', 401); return; }

  let claims: ReturnType<typeof verifyToken>;
  try {
    claims = verifyToken(bearer[1]);
  } catch {
    sendError(res, 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ', 401);
    return;
  }

  const session = await prisma.authSession.findUnique({
    where: { id: claims.sessionId },
    select: { userId: true, expiresAt: true, user: { select: { id: true, email: true, role: true, lockedAt: true } } },
  });
  if (!session || session.userId !== claims.userId || session.expiresAt <= new Date() || session.user.lockedAt ||
    (session.user.role === 'ADMIN' && !claims.adminSession)) {
    sendError(res, 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ', 401);
    return;
  }
  req.user = {
    id: session.user.id, email: session.user.email, role: session.user.role, sessionId: claims.sessionId,
  };
  next();
}
