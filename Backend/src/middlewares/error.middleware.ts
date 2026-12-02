import { randomUUID } from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { prismaErrorCode } from '../config/prisma';
import { HttpError } from '../utils/httpError';
import { sendError } from '../utils/response';

const databaseUnavailable = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1010', 'P1017', 'P2021', 'P2022', 'P2024', 'P2037']);

export function errorMiddleware(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) { next(err); return; }
  if (err instanceof ZodError) {
    sendError(res, 'Dữ liệu không hợp lệ', 400, {
      details: err.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message })),
    });
    return;
  }
  if (err instanceof HttpError && err.statusCode < 500) {
    sendError(res, err.message, err.statusCode, err.code ? { code: err.code } : undefined);
    return;
  }
  if (err instanceof MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    sendError(res, tooLarge ? 'Ảnh vượt giới hạn 5 MiB' : 'Dữ liệu tải ảnh không hợp lệ', tooLarge ? 413 : 400);
    return;
  }
  if (typeof err === 'object' && err !== null && 'type' in err) {
    if (err.type === 'entity.parse.failed') { sendError(res, 'Định dạng JSON không hợp lệ', 400); return; }
    if (err.type === 'entity.too.large' || err.type === 'parameters.too.many') {
      sendError(res, 'Nội dung vượt giới hạn', 413); return;
    }
    if (err.type === 'charset.unsupported' || err.type === 'encoding.unsupported') {
      sendError(res, 'Bảng mã hoặc kiểu mã hóa không được hỗ trợ', 415); return;
    }
  }
  if (err instanceof URIError && 'status' in err && err.status === 400) {
    sendError(res, 'Đường dẫn không hợp lệ', 400);
    return;
  }

  const initError = err instanceof Prisma.PrismaClientInitializationError;
  const prismaCode = prismaErrorCode(err);
  if (prismaCode === 'P2025') { sendError(res, 'Không tìm thấy dữ liệu', 404); return; }
  if (prismaCode && ['P2002', 'P2003', 'P2034'].includes(prismaCode)) {
    sendError(res, 'Dữ liệu đang xung đột. Vui lòng kiểm tra và thử lại.', 409);
    return;
  }
  if (prismaCode === 'P2000') { sendError(res, 'Dữ liệu vượt giới hạn cho phép', 400); return; }

  const unavailable = initError || Boolean(prismaCode && databaseUnavailable.has(prismaCode));
  const requestId = randomUUID();
  console.error('[api.error]', {
    requestId, method: req.method, status: unavailable ? 503 : 500,
    prismaCode,
  });
  sendError(res, unavailable ? 'Cơ sở dữ liệu chưa sẵn sàng' : 'Lỗi hệ thống máy chủ', unavailable ? 503 : 500, { requestId });
}
