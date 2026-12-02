import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';
import { changeAccount, dashboard, listUsers } from '../services/admin.service';
import { sendSuccess } from '../utils/response';
import { AuthRequest } from '../types';
import { businessController } from '../controllers/business.controller';
import { mailSettings } from '../config/env';
import { readLocalInbox, removeLocalMail } from '../services/mail.service';
import { HttpError } from '../utils/httpError';
import { adminCommerceRoutes } from './commerce.routes';

const router = Router();
const userId = z.coerce.number().int().min(1).max(2_147_483_647);
const role = z.enum(['ADMIN', 'CUSTOMER']);
const userQuery = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(191).default(''),
  role: role.optional(),
  state: z.enum(['ACTIVE', 'LOCKED']).optional(),
});

router.use(authMiddleware, roleMiddleware('ADMIN'));
router.use(adminCommerceRoutes);
router.use('/dev-mail', (req, res, next) => {
  if (mailSettings()?.provider !== 'local' || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
    throw new HttpError(404, 'Không tìm thấy hộp thư development.');
  }
  res.set('Cache-Control', 'no-store');
  next();
});
router.get('/dev-mail', (_req, res) => { sendSuccess(res, readLocalInbox()); });
router.delete('/dev-mail/:id', (req, res) => { removeLocalMail(userId.parse(req.params.id)); sendSuccess(res, null); });
router.get('/reviews', businessController.reviews);
router.patch('/reviews/:id', businessController.moderateReview);
router.get('/contacts', businessController.contacts);
router.patch('/contacts/:id', businessController.updateContact);
router.post('/contacts/:id/reply', businessController.reply);
router.post('/inventory/:id/receipts', businessController.receive);
router.get('/inventory/movements', businessController.movements);
router.get('/inventory/returns/:id', businessController.returnable);
router.post('/inventory/returns/:id', businessController.receiveReturn);
router.get('/dashboard', async (_req, res) => { sendSuccess(res, await dashboard()); });
router.get('/users', async (req, res) => {
  const { users, pagination } = await listUsers(userQuery.parse(req.query));
  sendSuccess(res, users, undefined, undefined, pagination);
});
router.patch('/users/:id/role', async (req: AuthRequest, res) => {
  const change = z.object({ role }).parse(req.body);
  sendSuccess(res, await changeAccount(req.user!.id, userId.parse(req.params.id), change));
});

export default router;
