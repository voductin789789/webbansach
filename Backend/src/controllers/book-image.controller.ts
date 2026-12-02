import type { Request } from 'express';
import { z } from 'zod';
import { withStoredImage } from '../middlewares/upload.middleware';
import { bookImageService } from '../services/book-image.service';
import { HttpError } from '../utils/httpError';

const id = z.coerce.number().int().positive().max(2_147_483_647);
const text = z.string().trim().max(191).transform(value => value || null).nullable().optional();
const metadata = z.object({
  alt: text,
  rights: text,
  sourceUrl: z.string().trim().max(512).transform(value => value || null)
    .refine(value => {
      if (value === null) return true;
      const url = URL.parse(value);
      return !!url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    }, 'Nguồn ảnh phải là URL HTTP hoặc HTTPS.').nullable().optional(),
  makeCover: z.preprocess(value => value === 'true' ? true : value === 'false' ? false : value, z.boolean()).optional(),
});

export async function addBookImage(req: Request) {
  const bookId = id.parse(req.params.id);
  const data = metadata.parse(req.body ?? {});
  if (!req.file || !data.rights) throw new HttpError(400, 'Cần chọn ảnh và ghi rõ quyền sử dụng.');
  return withStoredImage(req.file, true, image => bookImageService.add(bookId, image, data));
}

export async function updateBookImage(req: Request) {
  const bookId = id.parse(req.params.id);
  const imageId = id.parse(req.params.imageId);
  const data = metadata.parse(req.body ?? {});
  if (!req.file) return bookImageService.update(bookId, imageId, data);
  if (!data.rights) throw new HttpError(400, 'Cần ghi rõ quyền sử dụng của ảnh thay thế.');
  return withStoredImage(req.file, true, image => bookImageService.update(bookId, imageId,
    { sourceUrl: null, ...data }, image));
}

export async function deleteBookImage(req: Request) {
  return bookImageService.remove(id.parse(req.params.id), id.parse(req.params.imageId));
}
