import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';
import { forgotPasswordLimiter, loginLimiter, registerLimiter, resetPasswordLimiter } from '../middlewares/rateLimit';

const router = Router();

router.post('/register', registerLimiter, (req, res, next) => authController.register(req, res, next));
router.post('/login', loginLimiter, (req, res, next) => authController.login(req, res, next));
router.post('/forgot-password', forgotPasswordLimiter, (req, res) => authController.forgotPassword(req, res));
router.post('/reset-password', resetPasswordLimiter, (req, res) => authController.resetPassword(req, res));
router.post('/logout', authMiddleware, (req, res) => authController.logout(req, res));
router.put('/password', authMiddleware, (req, res) => authController.changePassword(req, res));
router.patch('/accounts/:id/lock', authMiddleware, roleMiddleware('ADMIN'), (req, res) => authController.setAccountLock(req, res));
router.get('/me', authMiddleware, (req, res, next) => authController.getProfile(req, res, next));
router.put('/profile', authMiddleware, (req, res, next) => authController.updateProfile(req, res, next));

export default router;

