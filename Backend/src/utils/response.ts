import { Response } from 'express';
import { ApiResponse } from '../types';

export const sendSuccess = <T>(
  res: Response,
  data?: T,
  message: string = 'Thành công',
  statusCode: number = 200,
  pagination?: ApiResponse['pagination']
): Response => {
  const responseBody: ApiResponse<T> = {
    success: true,
    message,
    ...(data !== undefined && { data }),
    ...(pagination && { pagination }),
  };
  return res.status(statusCode).json(responseBody);
};

export const sendError = (
  res: Response,
  message: string = 'Đã có lỗi xảy ra',
  statusCode: number = 500,
  options?: Pick<ApiResponse, 'code' | 'requestId' | 'details'>
): Response => {
  const responseBody: ApiResponse = {
    success: false,
    message,
    code: options?.code ?? ({
      400: 'BAD_REQUEST', 401: 'UNAUTHENTICATED', 403: 'FORBIDDEN', 404: 'NOT_FOUND',
      409: 'CONFLICT', 413: 'PAYLOAD_TOO_LARGE', 415: 'UNSUPPORTED_MEDIA_TYPE', 422: 'INVALID_INPUT', 429: 'RATE_LIMITED',
      503: 'DATABASE_UNAVAILABLE',
    } as Partial<Record<number, string>>)[statusCode] ?? 'INTERNAL_ERROR',
    ...options,
  };
  return res.status(statusCode).json(responseBody);
};

