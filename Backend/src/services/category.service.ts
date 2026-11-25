import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';

export class CategoryService {
  async getAll(admin = false) {
    return prisma.category.findMany({
      where: admin ? {} : { isActive: true },
      include: {
        _count: {
          select: { books: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getById(id: number, admin = false) {
    const category = await prisma.category.findUnique({
      where: { id, ...(admin ? {} : { isActive: true }) },
      include: { books: true },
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
    await this.getById(id, true);
    return prisma.category.delete({
      where: { id },
    });
  }
}

export const categoryService = new CategoryService();

