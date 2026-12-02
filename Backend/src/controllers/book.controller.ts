import { Request, Response, NextFunction } from 'express';
import { bookService } from '../services/book.service';
import { createBookSchema, updateBookSchema, queryBookSchema } from '../validators/book.validator';
import { sendSuccess } from '../utils/response';
import { withCover } from '../middlewares/upload.middleware';
import { HttpError } from '../utils/httpError';
import { z } from 'zod';
import type { AuthRequest } from '../types';

const bookId = z.coerce.number().int().min(1).max(2_147_483_647);

export class BookController {
  async getAll(req: Request, res: Response, next: NextFunction, admin = false): Promise<void> {
    try {
      const query = queryBookSchema.parse(req.query);
      const { books, pagination } = await bookService.getAll(query, admin);
      sendSuccess(res, books, 'Lấy danh sách sách thành công', 200, pagination);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction, admin = false): Promise<void> {
    try {
      const id = bookId.parse(req.params.id);
      const book = await bookService.getById(id, admin);
      sendSuccess(res, book, 'Lấy thông tin sách thành công');
    } catch (error) {
      next(error);
    }
  }

  async getBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
      if (!slug) {
        throw new HttpError(400, 'Slug không hợp lệ');
      }
      const book = await bookService.getBySlug(slug);
      sendSuccess(res, book, 'Lấy thông tin sách thành công');
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = createBookSchema.parse(req.body);
      const newBook = await withCover(req.file, (coverImage, hash) =>
        bookService.create(coverImage === undefined ? data : { ...data, coverImage }, hash, req.user?.id));
      sendSuccess(res, newBook, 'Thêm sách mới thành công', 201);
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = bookId.parse(req.params.id);
      const data = updateBookSchema.parse(req.body);
      const updatedBook = await withCover(req.file, (coverImage, hash) =>
        bookService.update(id, coverImage === undefined ? data : { ...data, coverImage }, hash, req.user?.id));
      sendSuccess(res, updatedBook, 'Cập nhật sách thành công');
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = bookId.parse(req.params.id);
      await bookService.delete(id);
      sendSuccess(res, null, 'Xóa sách thành công');
    } catch (error) {
      next(error);
    }
  }
}

export const bookController = new BookController();
