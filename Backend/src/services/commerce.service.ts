import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { integerSetting } from '../config/env';
import { HttpError } from '../utils/httpError';
import { maxVnd, quotedPrice } from '../utils/money';

export async function checkoutAmounts(tx: Prisma.TransactionClient, subtotal: Prisma.Decimal, userId: number,
  code?: string, lock = false) {
  const fee = integerSetting('SHIPPING_FEE_VND', 25000, 0, 1_000_000);
  const threshold = integerSetting('FREE_SHIPPING_FROM_VND', 300000, 0, 2_147_483_647);
  const shippingFee = new Prisma.Decimal(subtotal.lessThan(threshold) ? fee : 0);
  let voucherDiscount = new Prisma.Decimal(0);
  let voucherId: number | undefined;
  if (code) {
    if (lock) await tx.$queryRaw`SELECT id FROM vouchers WHERE code = ${code} FOR UPDATE`;
    const voucher = await tx.voucher.findUnique({ where: { code } });
    const now = new Date();
    const unavailable = () => new HttpError(409, 'Voucher không khả dụng cho đơn này.', 'VOUCHER_UNAVAILABLE');
    if (!voucher || !voucher.isActive || now < voucher.startsAt || now >= voucher.expiresAt ||
      subtotal.lessThan(voucher.minimumSubtotal)) throw unavailable();
    const where = { voucherId: voucher.id, orderStatus: { not: 'CANCELLED' as const } };
    const [used, owned] = await Promise.all([
      tx.order.count({ where }), tx.order.count({ where: { ...where, userId } }),
    ]);
    if (used >= voucher.usageLimit || owned) throw unavailable();
    voucherId = voucher.id;
    voucherDiscount = Prisma.Decimal.min(subtotal, voucher.kind === 'FIXED' ? voucher.value :
      subtotal.times(voucher.value).div(100).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP));
  }
  const total = subtotal.plus(shippingFee).minus(voucherDiscount);
  if (total.greaterThan(maxVnd)) throw new HttpError(422, 'Tổng tiền vượt giới hạn hỗ trợ.');
  return { subtotal, shippingFee, voucherDiscount, voucherId, total };
}

export async function quoteCheckout(userId: number, items: { bookId: number; quantity: number }[], code?: string) {
  const quantities = new Map<number, number>();
  for (const item of items) {
    const quantity = (quantities.get(item.bookId) ?? 0) + item.quantity;
    if (quantity > 2_147_483_647) throw new HttpError(400, 'Số lượng vượt giới hạn.');
    quantities.set(item.bookId, quantity);
  }
  const books = await prisma.book.findMany({
    where: { id: { in: [...quantities.keys()] }, isActive: true, category: { isActive: true } },
    select: { id: true, price: true, discountPrice: true },
  });
  if (books.length !== quantities.size) throw new HttpError(409, 'Có sách không còn mở bán.');
  const subtotal = books.reduce((sum, book) => sum.plus(quotedPrice(book.discountPrice ?? book.price).times(quantities.get(book.id)!)),
    new Prisma.Decimal(0));
  const amounts = await checkoutAmounts(prisma, subtotal, userId, code);
  return { subtotal: amounts.subtotal, shippingFee: amounts.shippingFee, discount: amounts.voucherDiscount, total: amounts.total };
}

type AddressInput = { recipientName: string; recipientPhone: string; shippingAddress: string; isDefault: boolean };

export function listAddresses(userId: number) {
  return prisma.shippingAddress.findMany({ where: { userId }, orderBy: [{ isDefault: 'desc' }, { id: 'asc' }] });
}

export function saveAddress(userId: number, data: AddressInput, id?: number) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    const existing = id ? await tx.shippingAddress.findUniqueOrThrow({ where: { id, userId } }) : undefined;
    const count = existing ? undefined : await tx.shippingAddress.count({ where: { userId } });
    if (count !== undefined && count >= 20) throw new HttpError(409, 'Tối đa 20 địa chỉ giao hàng.');
    const isDefault = data.isDefault || count === 0 || existing?.isDefault === true;
    if (isDefault) await tx.shippingAddress.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    const fields = { ...data, isDefault };
    return id ? tx.shippingAddress.update({ where: { id, userId }, data: fields }) :
      tx.shippingAddress.create({ data: { ...fields, userId } });
  });
}

export function deleteAddress(userId: number, id: number) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    const removed = await tx.shippingAddress.delete({ where: { id, userId } });
    if (removed.isDefault) {
      const next = await tx.shippingAddress.findFirst({ where: { userId }, orderBy: { id: 'asc' } });
      if (next) await tx.shippingAddress.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
