import { Request } from 'express';

export type UserRole = 'ADMIN' | 'CUSTOMER';

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: UserRole;
  sessionId: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  code?: string;
  requestId?: string;
  details?: { path: string; message: string }[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

