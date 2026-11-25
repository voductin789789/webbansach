import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';
import { decimalVnd } from '../utils/money';
import { CreateBookInput, UpdateBookInput, QueryBookInput } from '../validators/book.validator';

function publicPrices<T extends { price: number; discountPrice: number | null }>(book: T): T {
  return {
    ...book, price: decimalVnd(book.price).toNumber(),
    discountPrice: book.discountPrice === null ? null : decimalVnd(book.discountPrice).toNumber(),
  };
}

export class BookService {
  async getAll(query: QueryBookInput, admin = false) {
    const { page, limit, search, author, categoryId, minPrice, maxPrice, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.BookWhereInput = admin ? {} : { category: { isActive: true } };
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

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }

    const [total, books] = await Promise.all([
      prisma.book.count({ where }),
      prisma.book.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
        },
      }),
    ]);

    return {
      books: admin ? books : books.map(publicPrices),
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
      where: { id, ...(admin ? {} : { category: { isActive: true } }) },
      include: {
        category: true,
        reviews: {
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

    return admin ? book : publicPrices(book);
  }

  async getBySlug(slug: string) {
    const book = await prisma.book.findUnique({
      where: { slug, category: { isActive: true } },
      include: {
        category: true,
        reviews: {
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

    return publicPrices(book);
  }

  async getAuthors(search: string, page: number, limit: number) {
    const groups = await prisma.book.groupBy({
      by: ['author'],
      where: { category: { isActive: true }, author: { contains: search, notIn: ['', 'Đang cập nhật'] } },
      orderBy: { author: 'asc' },
      skip: (page - 1) * limit,
      take: limit + 1,
      _count: { _all: true },
    });
    return { authors: groups.slice(0, limit).map(row => ({ name: row.author, books: row._count._all })), hasMore: groups.length > limit };
  }

  async create(data: CreateBookInput) {
    const slug = data.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-') + `-${Date.now()}`;

    return prisma.book.create({
      data: {
        ...data,
        slug,
      },
      include: {
        category: true,
      },
    });
  }

  async update(id: number, data: UpdateBookInput) {
    const { stock, stockVersion, ...fields } = data;
    if (stock === undefined) {
      return prisma.book.update({
        where: { id },
        data: fields,
        include: { category: true },
      });
    }
    if (stockVersion === undefined) throw new HttpError(400, 'Cần gửi phiên bản tồn kho.');

    return prisma.$transaction(async tx => {
      // The version must be in the SQL UPDATE predicate, not only a preliminary lookup.
      const updated = await tx.book.updateMany({
        where: { id, stockVersion },
        data: { ...fields, stock, stockVersion: { increment: 1 } },
      });
      if (updated.count !== 1) {
        const book = await tx.book.findUnique({ where: { id }, select: { id: true } });
        if (!book) throw new HttpError(404, 'Không tìm thấy thông tin sách');
        throw new HttpError(409, 'Tồn kho đã thay đổi. Hãy tải tồn kho mới trước khi lưu.', 'STOCK_CONFLICT');
      }
      return tx.book.findUniqueOrThrow({ where: { id }, include: { category: true } });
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

