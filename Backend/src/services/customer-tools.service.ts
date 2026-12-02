import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';

const publicBook = { isActive: true, category: { isActive: true } };
const reviewAuthor = { user: { select: { name: true } } } as const;

export function listWishlist(userId: number, before?: number) {
  return prisma.wishlistItem.findMany({
    where: { userId, book: publicBook, ...(before ? { bookId: { lt: before } } : {}) },
    orderBy: { bookId: 'desc' }, take: 50,
    include: { book: { include: { category: { select: { name: true } } } } },
  });
}

export async function saveWishlistItem(userId: number, bookId: number) {
  if (!await prisma.book.findFirst({ where: { id: bookId, ...publicBook }, select: { id: true } })) {
    throw new HttpError(404, 'Không tìm thấy sách.');
  }
  try {
    await prisma.wishlistItem.create({ data: { userId, bookId } });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
  }
}

export function removeWishlistItem(userId: number, bookId: number) {
  return prisma.wishlistItem.deleteMany({ where: { userId, bookId } });
}

const deliveredItem = (userId: number, bookId: number) => ({ bookId, order: { userId, orderStatus: 'DELIVERED' as const } });

export async function reviewEligibility(userId: number, bookId: number) {
  const [purchase, review] = await Promise.all([
    prisma.orderItem.findFirst({ where: deliveredItem(userId, bookId), select: { id: true } }),
    prisma.review.findFirst({
      where: { userId, bookId, verifiedPurchase: true },
      select: { rating: true, comment: true, isHidden: true },
    }),
  ]);
  return { eligible: !!purchase, review };
}

export async function saveReview(userId: number, bookId: number, rating: number, comment: string) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM books WHERE id = ${bookId} FOR UPDATE`;
    const book = await tx.book.findFirst({ where: { id: bookId, ...publicBook }, select: { id: true } });
    if (!book) throw new HttpError(404, 'Không tìm thấy sách.');
    if (!await tx.orderItem.findFirst({ where: deliveredItem(userId, bookId), select: { id: true } })) {
      throw new HttpError(403, 'Bạn chỉ có thể đánh giá sách từ đơn đã giao.');
    }
    return tx.review.upsert({
      where: { userId_bookId_verifiedPurchase: { userId, bookId, verifiedPurchase: true } },
      update: { rating, comment },
      create: { userId, bookId, verifiedPurchase: true, rating, comment },
      include: reviewAuthor,
    });
  });
}

export function listReviews(before?: number) {
  return prisma.review.findMany({
    where: before ? { id: { lt: before } } : {},
    orderBy: { id: 'desc' }, take: 50,
    include: { ...reviewAuthor, book: { select: { title: true } } },
  });
}

export function moderateReview(id: number, isHidden: boolean) {
  return prisma.review.update({ where: { id }, data: { isHidden } });
}
