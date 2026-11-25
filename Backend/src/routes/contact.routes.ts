import { Router, Request, Response } from 'express';
import prisma from '../config/prisma';
import { contactLimiter } from '../middlewares/rateLimit';
import { sendError, sendSuccess } from '../utils/response';

const router = Router();
const subjects = new Set([
  'Tư vấn chọn sách', 'Hỗ trợ đặt hàng', 'Thông tin sản phẩm', 'Góp ý website', 'Vấn đề khác',
]);

// Công khai: tiếp nhận lời nhắn. Không công khai danh sách liên hệ để bảo vệ dữ liệu cá nhân.
router.post('/', contactLimiter, async (req: Request, res: Response): Promise<void> => {
  const { name, email, subject, message } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
  const cleanMessage = typeof message === 'string' ? message.trim() : '';

  if (cleanName.length < 2 || cleanName.length > 100 ||
      cleanEmail.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      !subjects.has(cleanSubject) || cleanMessage.length < 10 || cleanMessage.length > 3000) {
    sendError(res, 'Thông tin liên hệ chưa hợp lệ. Vui lòng kiểm tra lại nội dung.', 400);
    return;
  }
  await prisma.contactMessage.create({ data: { name: cleanName, email: cleanEmail, subject: cleanSubject, message: cleanMessage } });
  sendSuccess(res, undefined, 'Đã tiếp nhận yêu cầu liên hệ.', 201);
});

export default router;
