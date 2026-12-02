import { z } from 'zod';
import { decimalVnd, maxVnd } from '../utils/money';

const price = z.union([z.number(), z.string().trim().regex(/^\d+(?:\.\d+)?$/).transform(Number)])
  .pipe(z.number().min(0.0005).max(maxVnd))
  .transform(value => decimalVnd(value).toNumber());

const inventoryInteger = z.preprocess(
  (value) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  z.number().int().min(0).max(2_147_483_647),
);
const positiveInteger = inventoryInteger.refine(value => value > 0);
const priceBound = z.string().trim().regex(/^\d+(?:\.\d+)?$/)
  .transform(Number).pipe(z.number().nonnegative().max(maxVnd));

const isbn = z.string().transform(value => value.replace(/[\s-]/g, '').toUpperCase() || null).refine(value => {
  if (value === null) return true;
  const isbn10 = /^\d{9}[\dX]$/.test(value);
  if (!isbn10 && !/^97[89]\d{10}$/.test(value)) return false;
  const sum = [...value].reduce((total, digit, index) => total + (digit === 'X' ? 10 : Number(digit))
    * (isbn10 ? 10 - index : (index % 2 ? 3 : 1)), 0);
  return sum % (isbn10 ? 11 : 10) === 0;
}, 'ISBN không hợp lệ.').nullable();

const bookFields = z.object({
  title: z.string().trim().min(1, 'Tên sách không được để trống').max(191),
  author: z.string().trim().min(1, 'Tên tác giả không được để trống').max(191),
  description: z.string().optional(),
  price,
  discountPrice: price.optional(),
  coverImage: z.string().trim().max(191).optional(),
  isbn: isbn.optional(),
  isActive: z.preprocess(value => value === 'true' ? true : value === 'false' ? false : value, z.boolean()).optional(),
  pages: positiveInteger.optional(),
  publisher: z.string().max(191).optional(),
  publicationYear: positiveInteger.optional(),
  categoryId: positiveInteger,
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
  page: z.coerce.number().int().positive().max(100_000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(12),
  search: z.string().trim().max(191).optional(),
  author: z.string().trim().min(1).max(191).optional(),
  categoryId: positiveInteger.optional(),
  minPrice: priceBound.optional(),
  maxPrice: priceBound.optional(),
  sortBy: z.enum(['createdAt', 'price', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).refine(({ minPrice, maxPrice }) => minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice, {
  path: ['maxPrice'], message: 'Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu.',
});

export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
export type QueryBookInput = z.infer<typeof queryBookSchema>;

