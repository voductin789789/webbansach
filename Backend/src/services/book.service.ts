import { Prisma } from '@prisma/client';
import { recordStock } from './stock.service';
import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';
import { decimalVnd } from '../utils/money';
import { galleryInclude, lockBook, replaceLegacyCover } from './book-image.service';
import { CreateBookInput, UpdateBookInput, QueryBookInput } from '../validators/book.validator';

function publicPrices<T extends { price: number; discountPrice: number | null }>(book: T): T {
  return {
    ...book, price: decimalVnd(book.price).toNumber(),
    discountPrice: book.discountPrice === null ? null : decimalVnd(book.discountPrice).toNumber(),
  };
}

function publicDetail<T extends { price: number; discountPrice: number | null; reviews: { rating: number }[] }>(book: T) {
  const reviewCount = book.reviews.length;
  const rating = reviewCount ? book.reviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount : null;
  return { ...publicPrices(book), rating, reviewCount };
}

export class BookService {
  async getAll(query: QueryBookInput, admin = false) {
    const { page, limit, search, author, categoryId, minPrice, maxPrice, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.BookWhereInput = admin ? {} : { isActive: true, category: { isActive: true } };
    if (author) where.author = author;

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { author: { contains: search } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    const include = { category: { select: { id: true, name: true, slug: true } } } as const;
    const [total, books] = sortBy === 'price' || minPrice !== undefined || maxPrice !== undefined
      ? await prisma.$transaction(async tx => {
        // Match the three-decimal effective price returned by the catalog and used in checkout.
        const effectivePrice = Prisma.sql`ROUND(CAST(CAST(COALESCE(b.discountPrice, b.price) AS CHAR) AS DECIMAL(65, 25)), 3)`;
        const filters = [Prisma.sql`1 = 1`];
        if (!admin) filters.push(Prisma.sql`b.isActive = true AND c.isActive = true`);
        if (categoryId) filters.push(Prisma.sql`b.categoryId = ${categoryId}`);
        if (author) filters.push(Prisma.sql`b.author = ${author}`);
        if (search) {
          const pattern = `%${search}%`;
          filters.push(Prisma.sql`(b.title LIKE ${pattern} OR b.author LIKE ${pattern})`);
        }
        if (minPrice !== undefined) filters.push(Prisma.sql`${effectivePrice} >= ${new Prisma.Decimal(minPrice)}`);
        if (maxPrice !== undefined) filters.push(Prisma.sql`${effectivePrice} <= ${new Prisma.Decimal(maxPrice)}`);
        const from = Prisma.sql`FROM books b JOIN categories c ON c.id = b.categoryId WHERE ${Prisma.join(filters, ' AND ')}`;
        const column = { price: effectivePrice, createdAt: Prisma.sql`b.createdAt`, title: Prisma.sql`b.title` }[sortBy];
        const direction = sortOrder === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
        const [{ count }] = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count ${from}`;
        const rows = await tx.$queryRaw<{ id: number }[]>`
          SELECT b.id ${from} ORDER BY ${column} ${direction}, b.id ${direction} LIMIT ${limit} OFFSET ${skip}
        `;
        const pageBooks = await tx.book.findMany({ where: { id: { in: rows.map(row => row.id) } }, include });
        const byId = new Map(pageBooks.map(book => [book.id, book]));
        return [Number(count), rows.map(row => byId.get(row.id)!)] as const;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })
      : await Promise.all([
      prisma.book.count({ where }),
      prisma.book.findMany({
        where, skip, take: limit, orderBy: [{ [sortBy]: sortOrder }, { id: sortOrder }], include,
      }),
    ]);

    const ratings = admin || !books.length ? [] : await prisma.review.groupBy({
      by: ['bookId'], where: { bookId: { in: books.map(book => book.id) }, isHidden: false },
      _avg: { rating: true }, _count: { _all: true },
    });
    const byBook = new Map(ratings.map(row => [row.bookId, row]));
    return {
      books: admin ? books : books.map(book => ({
        ...publicPrices(book), rating: byBook.get(book.id)?._avg.rating ?? null,
        reviewCount: byBook.get(book.id)?._count._all ?? 0,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(id: number, admin = false) {
    const book = await prisma.book.findUnique({
      where: { id, ...(admin ? {} : { isActive: true, category: { isActive: true } }) },
      include: {
        images: galleryInclude,
        category: true,
        reviews: {
          ...(admin ? {} : { where: { isHidden: false } }),
          include: {
            user: {
              select: { id: true, name: true, avatar: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!book) {
      throw new HttpError(404, 'Không tìm thấy thông tin sách');
    }

    return admin ? book : publicDetail(book);
  }

  async getBySlug(slug: string) {
    const book = await prisma.book.findUnique({
      where: { slug, isActive: true, category: { isActive: true } },
      include: {
        images: galleryInclude,
        category: true,
        reviews: {
          where: { isHidden: false },
          include: {
            user: {
              select: { id: true, name: true, avatar: true },
            },
          },
        },
      },
    });

    if (!book) {
      throw new HttpError(404, 'Không tìm thấy thông tin sách');
    }

    return publicDetail(book);
  }

  async getAuthors(search: string, page: number, limit: number) {
    const groups = await prisma.book.groupBy({
      by: ['author'],
      where: { isActive: true, category: { isActive: true }, author: { contains: search, notIn: ['', 'Đang cập nhật'] } },
      orderBy: { author: 'asc' },
      skip: (page - 1) * limit,
      take: limit + 1,
      _count: { _all: true },
    });
    return { authors: groups.slice(0, limit).map(row => ({ name: row.author, books: row._count._all })), hasMore: groups.length > limit };
  }

  async create(data: CreateBookInput, contentHash?: string, actorId?: number) {
    const slug = data.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-') + `-${Date.now()}`;

    return prisma.$transaction(async tx => {
      const book = await tx.book.create({
      data: {
        ...data,
        slug,
        ...(data.coverImage && { images: { create: { url: data.coverImage, contentHash } } }),
      },
      include: {
        category: true,
      },
      });
      await recordStock(tx, book, 'RECEIPT', book.stock, actorId);
      return book;
    });
  }

  async update(id: number, data: UpdateBookInput, contentHash?: string, actorId?: number) {
    const { stock, stockVersion, coverImage, ...fields } = data;
    if (stock === undefined && coverImage === undefined) {
      return prisma.book.update({
        where: { id },
        data: fields,
        include: { category: true },
      });
    }
    if (stock !== undefined && stockVersion === undefined) throw new HttpError(400, 'Cần gửi phiên bản tồn kho.');

    return prisma.$transaction(async tx => {
      const previous = await lockBook(tx, id);
      const cover = coverImage === undefined ? {} : {
        coverImage: await replaceLegacyCover(tx, id, previous.coverImage, coverImage || null, contentHash),
      };
      if (stock === undefined) {
        return tx.book.update({ where: { id }, data: { ...fields, ...cover }, include: { category: true } });
      }
      // The version must be in the SQL UPDATE predicate, not only a preliminary lookup.
      const updated = await tx.book.updateMany({
        where: { id, stockVersion: { equals: stockVersion, lt: 2_147_483_647 } },
        data: { ...fields, ...cover, stock, stockVersion: { increment: 1 } },
      });
      if (updated.count !== 1) {
        const book = await tx.book.findUnique({ where: { id }, select: { id: true } });
        if (!book) throw new HttpError(404, 'Không tìm thấy thông tin sách');
        throw new HttpError(409, 'Tồn kho đã thay đổi. Hãy tải tồn kho mới trước khi lưu.', 'STOCK_CONFLICT');
      }
      const book = await tx.book.findUniqueOrThrow({ where: { id }, include: { category: true } });
      await recordStock(tx, book, 'ADJUSTMENT', book.stock - previous.stock, actorId);
      return book;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async delete(id: number) {
    await this.getById(id, true);
    return prisma.book.delete({
      where: { id },
    });
  }
}

export const bookService = new BookService();

