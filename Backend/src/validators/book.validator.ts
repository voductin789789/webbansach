import { z } from 'zod';
import { decimalVnd, maxVnd } from '../utils/money';

const price = z.union([z.number(), z.string().trim().regex(/^\d+(?:\.\d+)?$/).transform(Number)])
  .pipe(z.number().min(0.0005).max(maxVnd))
  .transform(value => decimalVnd(value).toNumber());

const inventoryInteger = z.preprocess(
  (value) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  z.number().int().min(0).max(2_147_483_647),
);

const bookFields = z.object({
  title: z.string().min(1, 'Tên sách không được để trống'),
  author: z.string().min(1, 'Tên tác giả không được để trống'),
  description: z.string().optional(),
  price,
  discountPrice: price.optional(),
  coverImage: z.string().optional(),
  pages: z.coerce.number().int().positive().optional(),
  publisher: z.string().optional(),
  publicationYear: z.coerce.number().int().optional(),
  categoryId: z.coerce.number().int().positive('Danh mục không hợp lệ'),
});

export const createBookSchema = bookFields.extend({ stock: inventoryInteger.default(0) });

export const updateBookSchema = bookFields.partial().extend({
  stock: inventoryInteger.optional(),
  stockVersion: inventoryInteger.optional(),
}).refine(({ stock, stockVersion }) => (stock === undefined) === (stockVersion === undefined), {
  path: ['stockVersion'],
  message: 'Cần gửi stock và stockVersion cùng nhau khi chỉnh tồn kho.',
});

export const queryBookSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(12),
  search: z.string().optional(),
  author: z.string().trim().min(1).max(191).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  sortBy: z.enum(['createdAt', 'price', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
export type QueryBookInput = z.infer<typeof queryBookSchema>;

