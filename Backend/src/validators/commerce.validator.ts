import { z } from 'zod';
export const voucherCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{2,31}$/);
export const addressInput = z.object({
  recipientName: z.string().trim().min(2).max(191),
  recipientPhone: z.string().trim().regex(/^0\d{9}$/),
  shippingAddress: z.string().trim().min(5).max(191),
  isDefault: z.boolean().default(false),
}).strict();
