import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';

export class CategoryService {
  async getAll(admin = false) {
    return prisma.category.findMany({
      where: admin ? {} : { isActive: true },
      include: {
        _count: {
          select: { books: admin ? true : { where: { isActive: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getById(id: number, admin = false) {
    const category = await prisma.category.findUnique({
      where: { id, ...(admin ? {} : { isActive: true }) },
      include: { books: admin ? true : { where: { isActive: true } } },
    });

    if (!category) {
      throw new HttpError(404, 'Không tìm thấy danh mục');
    }

    return category;
  }

  async create(data: { name: string; slug: string; description?: string; isActive?: boolean }) {
    const existing = await prisma.category.findUnique({
      where: { name: data.name },
    });

    if (existing) {
      throw new HttpError(409, 'Tên danh mục này đã tồn tại');
    }

    return prisma.category.create({ data });
  }

  async update(id: number, data: { name?: string; slug?: string; description?: string; isActive?: boolean }) {
    await this.getById(id, true);
    return prisma.category.update({
      where: { id },
      data,
    });
  }

  async delete(id: number) {
    return prisma.$transaction(async tx => {
      // Lock the parent so a book cannot be added between the check and deletion.
      const category = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM categories WHERE id = ${id} FOR UPDATE`;
      if (!category.length) throw new HttpError(404, 'Không tìm thấy danh mục');
      if (await tx.book.findFirst({ where: { categoryId: id }, select: { id: true } })) {
        throw new HttpError(409, 'Danh mục vẫn chứa sách. Hãy chuyển sách sang danh mục khác trước khi xóa.');
      }
      return tx.category.delete({ where: { id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}

export const categoryService = new CategoryService();

