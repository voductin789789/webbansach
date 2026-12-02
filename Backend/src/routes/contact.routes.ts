import { Router, Response } from 'express';
import type { AuthRequest } from '../types';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';
import prisma from '../config/prisma';
import { contactLimiter } from '../middlewares/rateLimit';
import { sendError, sendSuccess } from '../utils/response';

const router = Router();
const subjects = new Set([
  'Tư vấn chọn sách', 'Hỗ trợ đặt hàng', 'Thông tin sản phẩm', 'Góp ý website', 'Vấn đề khác',
]);

// Công khai: tiếp nhận lời nhắn. Không công khai danh sách liên hệ để bảo vệ dữ liệu cá nhân.
router.get('/mine', authMiddleware, roleMiddleware('CUSTOMER'), async (req: AuthRequest, res) => {
  const before = req.query.before === undefined ? 2_147_483_648 : Number(req.query.before);
  if (!Number.isInteger(before) || before < 1 || before > 2_147_483_648) {
    sendError(res, 'Trang liên hệ không hợp lệ.', 400);
    return;
  }
  res.set('Cache-Control', 'private, no-store');
  sendSuccess(res, await prisma.contactMessage.findMany({
    where: { customerId: req.user!.id, id: { lt: before } }, orderBy: { id: 'desc' }, take: 30,
    select: { id: true, subject: true, message: true, status: true, reply: true, createdAt: true },
  }));
});

router.post('/', contactLimiter, (req, res, next) => {
  return req.headers.authorization ? authMiddleware(req, res, next) : next();
}, async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, email, subject, message } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = req.user?.role === 'CUSTOMER' ? req.user.email
    : typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
  const cleanMessage = typeof message === 'string' ? message.trim() : '';

  if (cleanName.length < 2 || cleanName.length > 100 ||
      cleanEmail.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      !subjects.has(cleanSubject) || cleanMessage.length < 10 || cleanMessage.length > 3000) {
    sendError(res, 'Thông tin liên hệ chưa hợp lệ. Vui lòng kiểm tra lại nội dung.', 400);
    return;
  }
  await prisma.contactMessage.create({ data: {
    name: cleanName, email: cleanEmail, subject: cleanSubject, message: cleanMessage,
    customerId: req.user?.role === 'CUSTOMER' ? req.user.id : null,
  } });
  sendSuccess(res, undefined, 'Đã tiếp nhận yêu cầu liên hệ.', 201);
});

export default router;
