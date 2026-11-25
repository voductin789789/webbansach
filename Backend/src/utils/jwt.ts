import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { integerSetting, requireJwtSecret } from '../config/env';
import type { UserRole } from '../types';

const secret = requireJwtSecret();
const customerSeconds = integerSetting('JWT_CUSTOMER_TTL_SECONDS', 86_400, 900, 604_800);
const adminSeconds = integerSetting('JWT_ADMIN_TTL_SECONDS', 3_600, 60, 14_400);
if (adminSeconds >= customerSeconds) {
  throw new Error('JWT_ADMIN_TTL_SECONDS phải ngắn hơn JWT_CUSTOMER_TTL_SECONDS.');
}
const claims = z.object({
  sub: z.string().regex(/^[1-9]\d*$/), jti: z.uuid(), exp: z.number().int(), adminSession: z.boolean(),
});

export function generateToken(userId: number, sessionId: string, role: UserRole, now: Date) {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const exp = issuedAt + (role === 'ADMIN' ? adminSeconds : customerSeconds);
  const token = jwt.sign({ iat: issuedAt, exp, adminSession: role === 'ADMIN' }, secret, {
    algorithm: 'HS256', subject: String(userId), jwtid: sessionId, issuer: 'bookstore-api', audience: 'bookstore',
  });
  return { token, expiresAt: new Date(exp * 1000) };
}

export function verifyToken(token: string) {
  const verified = claims.parse(jwt.verify(token, secret, {
    algorithms: ['HS256'], issuer: 'bookstore-api', audience: 'bookstore',
  }));
  return { userId: Number(verified.sub), sessionId: verified.jti, adminSession: verified.adminSession };
}
