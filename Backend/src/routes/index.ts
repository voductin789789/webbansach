import { Router } from 'express';
import authRoutes from './auth.routes';
import categoryRoutes from './category.routes';
import bookRoutes from './book.routes';
import orderRoutes from './order.routes';
import contactRoutes from './contact.routes';
import cartRoutes from './cart.routes';
import prisma, { prismaErrorCode } from '../config/prisma';
import adminRoutes from './admin.routes';
import { z } from 'zod';
import { bookService } from '../services/book.service';
import { sendSuccess } from '../utils/response';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';
import { businessController } from '../controllers/business.controller';
import { addressRoutes } from './commerce.routes';

const router = Router();
const authorQuery = z.object({
  search: z.string().trim().max(191).default(''),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'OK', message: 'API Book Store is running smoothly' });
});

router.get('/ready', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await Promise.all([
      prisma.authSession.findFirst({ select: { id: true } }),
      prisma.user.findFirst({ select: { lockedAt: true } }),
      prisma.book.findFirst({ select: { stockVersion: true, isActive: true, isbn: true } }),
      prisma.bookImage.findFirst({ select: { id: true } }),
      prisma.wishlistItem.findFirst({ select: { bookId: true } }),
      prisma.stockMovement.findFirst({ select: { id: true } }),
      prisma.contactMessage.findFirst({ select: { status: true } }),
      prisma.review.findFirst({ select: { isHidden: true } }),
      prisma.shippingAddress.findFirst({ select: { id: true } }),
      prisma.voucher.findFirst({ select: { id: true } }),
      prisma.order.findFirst({ select: {
        requestHash: true, codCollectedAt: true, codCollectedById: true, totalPriceExact: true,
      } }),
      prisma.orderItem.findFirst({ select: { priceExact: true } }),
    ]);
    res.status(200).json({ status: 'READY' });
  } catch (error) {
    console.error('[api.ready]', { prismaCode: prismaErrorCode(error) });
    res.status(503).json({ status: 'NOT_READY', message: 'Database unavailable' });
  }
});

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.get('/authors', async (req, res) => {
  const { search, page, limit } = authorQuery.parse(req.query);
  sendSuccess(res, await bookService.getAuthors(search, page, limit));
});
router.use('/categories', categoryRoutes);
router.use('/books', bookRoutes);
router.use('/orders', orderRoutes);
router.use('/cart', cartRoutes);
router.use('/contact', contactRoutes);
router.use('/addresses', addressRoutes);
const wishlist = Router();
wishlist.use(authMiddleware, roleMiddleware('CUSTOMER'));
wishlist.get('/', businessController.wishlist);
wishlist.put('/:id', businessController.addWishlist);
wishlist.delete('/:id', businessController.removeWishlist);
router.use('/wishlist', wishlist);

export default router;
