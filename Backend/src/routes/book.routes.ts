import { Router } from 'express';
import { bookController } from '../controllers/book.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';
import { upload } from '../middlewares/upload.middleware';
import { addBookImage, deleteBookImage, updateBookImage } from '../controllers/book-image.controller';
import { sendSuccess } from '../utils/response';
import { businessController } from '../controllers/business.controller';

const router = Router();
const admin = roleMiddleware('ADMIN');
const customer = roleMiddleware('CUSTOMER');

router.get('/:id/review', authMiddleware, customer, businessController.reviewEligibility);
router.put('/:id/review', authMiddleware, customer, businessController.saveReview);

router.post('/:id/images', authMiddleware, admin, upload.single('image'), async (req, res) => {
  sendSuccess(res, await addBookImage(req), 'Đã thêm ảnh', 201);
});
router.patch('/:id/images/:imageId', authMiddleware, admin, upload.single('image'), async (req, res) => {
  sendSuccess(res, await updateBookImage(req), 'Đã cập nhật ảnh');
});
router.delete('/:id/images/:imageId', authMiddleware, admin, async (req, res) => {
  sendSuccess(res, await deleteBookImage(req), 'Đã xóa ảnh');
});

router.get('/admin', authMiddleware, admin, (req, res, next) => bookController.getAll(req, res, next, true));
router.get('/admin/:id', authMiddleware, admin, (req, res, next) => bookController.getById(req, res, next, true));

// Public routes
router.get('/', (req, res, next) => bookController.getAll(req, res, next));
router.get('/slug/:slug', (req, res, next) => bookController.getBySlug(req, res, next));
router.get('/:id', (req, res, next) => bookController.getById(req, res, next));

// Admin only routes (với upload file ảnh bìa coverImage)
router.post(
  '/',
  authMiddleware,
  roleMiddleware('ADMIN'),
  upload.single('coverImage'),
  (req, res, next) => bookController.create(req, res, next)
);

router.put(
  '/:id',
  authMiddleware,
  roleMiddleware('ADMIN'),
  upload.single('coverImage'),
  (req, res, next) => bookController.update(req, res, next)
);

router.delete(
  '/:id',
  authMiddleware,
  roleMiddleware('ADMIN'),
  (req, res, next) => bookController.delete(req, res, next)
);

export default router;

