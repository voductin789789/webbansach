import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import type { StoredImage } from '../middlewares/upload.middleware';
import { HttpError } from '../utils/httpError';

const maxImages = 5;
export const gallerySelect = {
  id: true, url: true, thumbnailUrl: true, alt: true, sourceUrl: true, rights: true,
} as const;

export const galleryInclude = { orderBy: { id: 'asc' }, select: gallerySelect } as const;

export async function lockBook(tx: Prisma.TransactionClient, id: number) {
  const [book] = await tx.$queryRaw<{ coverImage: string | null; stock: number }[]>`
    SELECT coverImage, stock FROM books WHERE id = ${id} FOR UPDATE
  `;
  if (!book) throw new HttpError(404, 'Không tìm thấy thông tin sách');
  return book;
}

async function result(tx: Prisma.TransactionClient, id: number) {
  return tx.book.findUniqueOrThrow({ where: { id }, select: { coverImage: true, images: galleryInclude } });
}

export async function replaceLegacyCover(
  tx: Prisma.TransactionClient, bookId: number, previous: string | null, next: string | null, contentHash?: string,
) {
  if (previous === next) return previous;
  if (next && await tx.bookImage.findUnique({ where: { bookId_url: { bookId, url: next } } })) return next;
  if (previous) await tx.bookImage.deleteMany({ where: { bookId, url: previous } });
  if (next) {
    if (await tx.bookImage.count({ where: { bookId } }) >= maxImages) throw new HttpError(409, 'Mỗi sách có tối đa 5 ảnh.');
    await tx.bookImage.create({ data: { bookId, url: next, contentHash } });
    return next;
  }
  return (await tx.bookImage.findFirst({ where: { bookId }, orderBy: { id: 'asc' }, select: { url: true } }))?.url ?? null;
}

interface ImageChanges {
  alt?: string | null;
  sourceUrl?: string | null;
  rights?: string | null;
  makeCover?: boolean;
}

export const bookImageService = {
  async add(bookId: number, image: StoredImage, { makeCover, ...metadata }: ImageChanges) {
    return prisma.$transaction(async tx => {
      const book = await lockBook(tx, bookId);
      // Covers from direct legacy imports may predate gallery rows.
      if (book.coverImage) await tx.bookImage.upsert({
        where: { bookId_url: { bookId, url: book.coverImage } },
        create: { bookId, url: book.coverImage }, update: {},
      });
      if (await tx.bookImage.count({ where: { bookId } }) >= maxImages) throw new HttpError(409, 'Mỗi sách có tối đa 5 ảnh.');
      await tx.bookImage.create({ data: { bookId, ...image, ...metadata } });
      if (!book.coverImage || makeCover) await tx.book.update({ where: { id: bookId }, data: { coverImage: image.url } });
      return result(tx, bookId);
    });
  },

  async update(bookId: number, id: number, { makeCover, ...metadata }: ImageChanges, image?: StoredImage) {
    return prisma.$transaction(async tx => {
      const book = await lockBook(tx, bookId);
      const previous = await tx.bookImage.findUnique({ where: { id, bookId }, select: { url: true } });
      if (!previous) throw new HttpError(404, 'Không tìm thấy ảnh của sách này');
      const updated = await tx.bookImage.update({ where: { id }, data: { ...metadata, ...image } });
      if (makeCover || (image && book.coverImage === previous.url)) {
        await tx.book.update({ where: { id: bookId }, data: { coverImage: updated.url } });
      }
      return result(tx, bookId);
    });
  },

  async remove(bookId: number, id: number) {
    return prisma.$transaction(async tx => {
      const book = await lockBook(tx, bookId);
      const removed = await tx.bookImage.delete({ where: { id, bookId }, select: { url: true } });
      if (book.coverImage === removed.url) {
        const next = await tx.bookImage.findFirst({ where: { bookId }, orderBy: { id: 'asc' }, select: { url: true } });
        await tx.book.update({ where: { id: bookId }, data: { coverImage: next?.url ?? null } });
      }
      return result(tx, bookId);
    });
  },
};
