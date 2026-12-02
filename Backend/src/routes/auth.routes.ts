import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';

import {
  forgotPasswordLimiter,
  loginLimiter,
  registerLimiter,
  resetPasswordLimiter,
} from '../middlewares/rateLimit';

const router = Router();

// Đăng ký.
router.post(
  '/register',
  registerLimiter,
  (req, res, next) =>
    authController.register(req, res, next)
);

// Đăng nhập.
router.post(
  '/login',
  loginLimiter,
  (req, res, next) =>
    authController.login(req, res, next)
);

// Gửi đường dẫn khôi phục mật khẩu.
router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  (req, res, next) =>
    authController.forgotPassword(req, res).catch(next)
);

// Quên mật khẩu: email + mật khẩu mới + xác nhận.
router.post(
  '/forgot-password-direct',
  resetPasswordLimiter,
  (req, res, next) =>
    authController.forgotPasswordDirect(req, res).catch(next)
);

// Đặt lại mật khẩu.
router.post(
  '/reset-password',
  resetPasswordLimiter,
  (req, res, next) =>
    authController.resetPassword(req, res).catch(next)
);

// Đăng xuất.
router.post(
  '/logout',
  authMiddleware,
  (req, res, next) =>
    authController.logout(req, res).catch(next)
);

// Đổi mật khẩu khi đã đăng nhập.
router.put(
  '/password',
  authMiddleware,
  (req, res, next) =>
    authController.changePassword(req, res).catch(next)
);

// Khóa hoặc mở khóa tài khoản.
router.patch(
  '/accounts/:id/lock',
  authMiddleware,
  roleMiddleware('ADMIN'),
  (req, res, next) =>
    authController.setAccountLock(req, res).catch(next)
);

// Lấy thông tin tài khoản.
router.get(
  '/me',
  authMiddleware,
  (req, res, next) =>
    authController.getProfile(req, res, next)
);

// Cập nhật thông tin cá nhân.
router.put(
  '/profile',
  authMiddleware,
  (req, res, next) =>
    authController.updateProfile(req, res, next)
);

export default router;