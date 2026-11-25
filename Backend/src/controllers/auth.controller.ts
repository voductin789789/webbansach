import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authService } from '../services/auth.service';
import { registerSchema, loginSchema, updateProfileSchema, changePasswordSchema, lockAccountSchema, forgotPasswordSchema, resetPasswordSchema } from '../validators/auth.validator';
import { sendError, sendSuccess } from '../utils/response';
import { AuthRequest } from '../types';
import { changeAccount } from '../services/admin.service';
import { requestPasswordReset, resetPassword } from '../services/password-reset.service';

export class AuthController {
  async forgotPassword(req: Request, res: Response): Promise<void> {
    res.set('Cache-Control', 'no-store');
    const { email } = forgotPasswordSchema.parse(req.body);
    if (!await requestPasswordReset(email)) {
      sendError(res, 'Gửi liên kết đặt lại mật khẩu hiện chưa được cấu hình.', 503, { code: 'PASSWORD_RESET_UNAVAILABLE' });
      return;
    }
    sendSuccess(res, undefined, 'Nếu email đủ điều kiện, bạn sẽ nhận được liên kết đặt lại mật khẩu.', 202);
  }

  async resetPassword(req: Request, res: Response): Promise<void> {
    res.set('Cache-Control', 'no-store');
    await resetPassword(resetPasswordSchema.parse(req.body));
    res.status(204).end();
  }

  async logout(req: AuthRequest, res: Response): Promise<void> {
    await authService.logout(req.user!.id, req.user!.sessionId);
    res.status(204).end();
  }

  async changePassword(req: AuthRequest, res: Response): Promise<void> {
    await authService.changePassword(req.user!.id, req.user!.sessionId, changePasswordSchema.parse(req.body));
    res.status(204).end();
  }

  async setAccountLock(req: AuthRequest, res: Response): Promise<void> {
    const id = z.coerce.number().int().min(1).max(2_147_483_647).parse(req.params.id);
    const { locked } = lockAccountSchema.parse(req.body);
    sendSuccess(res, await changeAccount(req.user!.id, id, { locked }));
  }

  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedData = registerSchema.parse(req.body);
      const result = await authService.register(validatedData);
      sendSuccess(res, result, 'Đăng ký tài khoản thành công', 201);
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedData = loginSchema.parse(req.body);
      const result = await authService.login(validatedData);
      sendSuccess(res, result, 'Đăng nhập thành công', 200);
    } catch (error) {
      next(error);
    }
  }

  async getProfile(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const user = await authService.getProfile(userId);
      sendSuccess(res, user, 'Lấy thông tin người dùng thành công');
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const validatedData = updateProfileSchema.parse(req.body);
      const updatedUser = await authService.updateProfile(userId, validatedData);
      sendSuccess(res, updatedUser, 'Cập nhật thông tin thành công');
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();

