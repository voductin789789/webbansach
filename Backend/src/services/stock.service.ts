import { Prisma, type StockMovementType } from '@prisma/client';
import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';

const maxStock = 2_147_483_647;

export async function recordStock(tx: Prisma.TransactionClient,
  book: { id: number; title: string; stock: number },
  type: StockMovementType, quantity: number, actorId?: number, orderId?: number, note?: string) {
  if (!quantity) return;
  await tx.stockMovement.create({ data: {
    bookId: book.id, bookTitle: book.title, stockAfter: book.stock, type, quantity, actorId, orderId, note,
  } });
}

export async function increaseStock(tx: Prisma.TransactionClient, bookId: number, quantity: number,
  type: 'RETURN' | 'RECEIPT', actorId: number, orderId?: number, note?: string) {
  const result = await tx.book.updateMany({
    where: { id: bookId, stock: { lte: maxStock - quantity }, stockVersion: { lt: maxStock } },
    data: { stock: { increment: quantity }, stockVersion: { increment: 1 } },
  });
  const book = await tx.book.findUnique({ where: { id: bookId }, select: { id: true, title: true, stock: true, stockVersion: true } });
  if (!book) throw new HttpError(404, 'Không tìm thấy sách.');
  if (!result.count) throw new HttpError(409, 'Tồn kho hoặc phiên bản vượt giới hạn.');
  await recordStock(tx, book, type, quantity, actorId, orderId, note);
  return book;
}

export function receiveStock(bookId: number, quantity: number, actorId: number, note?: string) {
  return prisma.$transaction(tx => increaseStock(tx, bookId, quantity, 'RECEIPT', actorId, undefined, note),
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export function stockHistory(bookId: number | undefined, before: number | undefined) {
  return prisma.stockMovement.findMany({
    where: { bookId, ...(before ? { id: { lt: before } } : {}) },
    orderBy: { id: 'desc' }, take: 50,
  });
}

export async function returnableItems(orderId: number, tx: Prisma.TransactionClient = prisma) {
  const order = await tx.order.findUnique({ where: { id: orderId }, select: {
    orderStatus: true, items: { select: { bookId: true, quantity: true, book: { select: { title: true } } } },
  } });
  if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
  if (order.orderStatus !== 'DELIVERED') throw new HttpError(409, 'Chỉ nhận trả hàng cho đơn đã giao.');
  const returned = await tx.stockMovement.groupBy({
    by: ['bookId'], where: { orderId, type: 'RETURN' }, _sum: { quantity: true },
  });
  const totals = new Map<number, { bookId: number; title: string; sold: number; returned: number }>();
  for (const item of order.items) {
    const previous = totals.get(item.bookId);
    if (previous) previous.sold += item.quantity;
    else totals.set(item.bookId, {
      bookId: item.bookId, title: item.book.title, sold: item.quantity,
      returned: returned.find(value => value.bookId === item.bookId)?._sum.quantity ?? 0,
    });
  }
  return [...totals.values()];
}

export function receiveReturnedItem(orderId: number, bookId: number, quantity: number,
  expectedReturned: number, adminId: number, note: string) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
    const item = (await returnableItems(orderId, tx)).find(row => row.bookId === bookId);
    if (!item) throw new HttpError(404, 'Sách không thuộc đơn hàng.');
    if (item.returned !== expectedReturned || quantity > item.sold - item.returned) {
      throw new HttpError(409, 'Số lượng hoàn đã thay đổi hoặc vượt số lượng đã mua. Hãy tải lại.');
    }
    return increaseStock(tx, bookId, quantity, 'RETURN', adminId, orderId, note);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
