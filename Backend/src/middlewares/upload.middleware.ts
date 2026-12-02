import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { HttpError } from '../utils/httpError';

const maxBytes = 5 * 1024 * 1024;
const maxSide = 4096;
const maxPixels = 12_000_000;
export const uploadDir = path.resolve(process.env.UPLOAD_DIRECTORY ?? path.resolve(__dirname, '../../upload'));

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes, files: 1, fields: 20, parts: 22, fieldSize: 64 * 1024 },
});

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function rasterFormat(buffer: Buffer) {
  if (buffer.subarray(0, 8).equals(pngSignature)) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) return 'gif';
  return null;
}

async function encodeCover(file: Express.Multer.File): Promise<Buffer> {
  const format = rasterFormat(file.buffer);
  if (!format || file.mimetype !== `image/${format}`) {
    throw new HttpError(400, 'Nội dung ảnh phải khớp định dạng JPEG, PNG, WebP hoặc GIF đã khai báo.');
  }
  try {
    const image = sharp(file.buffer, { limitInputPixels: maxPixels, failOn: 'warning' });
    const { width, height, pages, format: decoded } = await image.metadata();
    if (!width || !height || width > maxSide || height > maxSide || decoded !== format || (pages ?? 1) !== 1) {
      throw new HttpError(400, 'Ảnh phải có một khung hình, mỗi chiều tối đa 4096 px và tối đa 12 triệu pixel.');
    }
    const bytes = await image.autoOrient().webp({ quality: 82 }).toBuffer();
    if (bytes.length > maxBytes) throw new HttpError(413, 'Ảnh vượt giới hạn 5 MiB.');
    return bytes;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'Không thể giải mã ảnh hoặc ảnh vượt giới hạn kích thước.');
  }
}

export interface StoredImage {
  url: string;
  thumbnailUrl?: string;
  contentHash: string;
}

export async function withStoredImage<T>(
  file: Express.Multer.File,
  thumbnail: boolean,
  operation: (image: StoredImage) => Promise<T>,
): Promise<T> {
  const bytes = await encodeCover(file);
  const directory = path.join(uploadDir, 'images');
  await mkdir(directory, { recursive: true });
  const id = randomUUID();
  const filename = `${id}.webp`;
  const thumbnailName = `${id}-thumb.webp`;
  const created: string[] = [];
  async function write(name: string, data: Buffer) {
    const fullPath = path.join(directory, name);
    const handle = await open(fullPath, 'wx');
    created.push(fullPath);
    try { await handle.writeFile(data); }
    finally { await handle.close(); }
  }
  try {
    await write(filename, bytes);
    if (thumbnail) {
      await write(thumbnailName, await sharp(bytes).resize({ width: 240, height: 240, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78 }).toBuffer());
    }
    return await operation({
      url: `/uploads/images/${filename}`,
      thumbnailUrl: thumbnail ? `/uploads/images/${thumbnailName}` : undefined,
      contentHash: createHash('sha256').update(bytes).digest('hex'),
    });
  } catch (error) {
    await Promise.all(created.map(filePath => unlink(filePath)
      .catch(() => console.error('[upload.cleanup] Failed to remove new image'))));
    throw error;
  }
}

export async function withCover<T>(
  file: Express.Multer.File | undefined,
  operation: (coverImage?: string, contentHash?: string) => Promise<T>,
): Promise<T> {
  return file ? withStoredImage(file, false, image => operation(image.url, image.contentHash)) : operation();
}
