import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

import { authService } from '../services/auth.service';

import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  lockAccountSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  demoResetPasswordSchema,
} from '../validators/auth.validator';

import { sendSuccess } from '../utils/response';
import { AuthRequest } from '../types';
import { changeAccount } from '../services/admin.service';

import {
  requestPasswordReset,
  resetPassword,
  resetPasswordByEmail,
} from '../services/password-reset.service';

export class AuthController {

  // Gửi đường dẫn khôi phục mật khẩu.
  async forgotPassword(
    req: Request,
    res: Response
  ): Promise<void> {
    res.set('Cache-Control', 'no-store');

    const { email } =
      forgotPasswordSchema.parse(req.body);

    await requestPasswordReset(email);

    sendSuccess(
      res,
      undefined,
      'Nếu tài khoản đủ điều kiện, đường dẫn khôi phục sẽ được gửi đến email.',
      202
    );
  }

  // Đặt lại mật khẩu trong MySQL.
  async resetPassword(
    req: Request,
    res: Response
  ): Promise<void> {
    res.set('Cache-Control', 'no-store');

    const data = resetPasswordSchema.parse(req.body);

    await resetPassword(data);

    sendSuccess(
      res,
      { passwordChanged: true },
      'Đặt lại mật khẩu thành công.',
      200
    );
  }

  // Quên mật khẩu: nhập email + mật khẩu mới, lưu thẳng vào database.
  async forgotPasswordDirect(
    req: Request,
    res: Response
  ): Promise<void> {
    res.set('Cache-Control', 'no-store');

    const data = demoResetPasswordSchema.parse(req.body);

    await resetPasswordByEmail(data);

    sendSuccess(
      res,
      { passwordChanged: true },
      'Đặt lại mật khẩu thành công.',
      200
    );
  }

  // Đăng xuất.
  async logout(
    req: AuthRequest,
    res: Response
  ): Promise<void> {
    await authService.logout(
      req.user!.id,
      req.user!.sessionId
    );

    res.status(204).end();
  }

  // Đổi mật khẩu khi đã đăng nhập.
  async changePassword(
    req: AuthRequest,
    res: Response
  ): Promise<void> {
    await authService.changePassword(
      req.user!.id,
      req.user!.sessionId,
      changePasswordSchema.parse(req.body)
    );

    res.status(204).end();
  }

  // Khóa hoặc mở khóa tài khoản.
  async setAccountLock(
    req: AuthRequest,
    res: Response
  ): Promise<void> {
    const id = z.coerce.number()
      .int()
      .min(1)
      .max(2_147_483_647)
      .parse(req.params.id);

    const { locked } =
      lockAccountSchema.parse(req.body);

    sendSuccess(
      res,
      await changeAccount(
        req.user!.id,
        id,
        { locked }
      )
    );
  }

  // Đăng ký.
  async register(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = registerSchema.parse(req.body);

      const result = await authService.register(data);

      sendSuccess(
        res,
        result,
        'Đăng ký tài khoản thành công',
        201
      );
    } catch (error) {
      next(error);
    }
  }

  // Đăng nhập.
  async login(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = loginSchema.parse(req.body);

      const result = await authService.login(data);

      sendSuccess(
        res,
        result,
        'Đăng nhập thành công',
        200
      );
    } catch (error) {
      next(error);
    }
  }

  // Lấy thông tin cá nhân.
  async getProfile(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = await authService.getProfile(
        req.user!.id
      );

      sendSuccess(
        res,
        user,
        'Lấy thông tin người dùng thành công'
      );
    } catch (error) {
      next(error);
    }
  }

  // Cập nhật thông tin cá nhân.
  async updateProfile(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = updateProfileSchema.parse(req.body);

      const user = await authService.updateProfile(
        req.user!.id,
        data
      );

      sendSuccess(
        res,
        user,
        'Cập nhật thông tin thành công'
      );
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();