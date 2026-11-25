import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { REAL_BOOKS_200 } from './realBooks200';

function generateSVG(book: typeof REAL_BOOKS_200[0]): string {
  const [c1, c2] = book.bgGradient;
  const titleLines = wrapText(book.title, 18);
  const subtitle = book.subtitle || book.author;
  
  const titleSvg = titleLines.map((line, idx) => {
    const y = 300 + idx * 36;
    return `<text x="200" y="${y}" text-anchor="middle" font-family="'Helvetica Neue', Arial, sans-serif" font-size="28" font-weight="bold" fill="#ffffff" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.4))">${escapeXml(line)}</text>`;
  }).join('\n    ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 580" width="400" height="580">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <linearGradient id="spine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="rgba(0,0,0,0.35)" />
      <stop offset="25%" stop-color="rgba(255,255,255,0.15)" />
      <stop offset="50%" stop-color="rgba(0,0,0,0.1)" />
      <stop offset="100%" stop-color="rgba(0,0,0,0.4)" />
    </linearGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFE000" />
      <stop offset="100%" stop-color="#799F0C" />
    </linearGradient>
  </defs>

  <!-- Nền bìa sách -->
  <rect x="0" y="0" width="400" height="580" rx="10" fill="url(#bgGrad)" />

  <!-- Khung viền thanh lịch -->
  <rect x="18" y="18" width="364" height="544" rx="6" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" />
  <rect x="24" y="24" width="352" height="532" rx="4" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1" />

  <!-- Huy hiệu / Thể loại phía trên -->
  <rect x="130" y="45" width="140" height="28" rx="14" fill="rgba(255,255,255,0.18)" />
  <text x="200" y="64" text-anchor="middle" font-family="'Helvetica Neue', Arial, sans-serif" font-size="12" font-weight="600" fill="#ffffff" letter-spacing="2">BOOKSTORE</text>

  <!-- Họa tiết trang trí giữa -->
  <g transform="translate(200, 175)">
    <circle cx="0" cy="0" r="54" fill="rgba(255,255,255,0.06)" />
    <circle cx="0" cy="0" r="42" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1.5" stroke-dasharray="4 3" />
    <circle cx="0" cy="0" r="28" fill="rgba(255,255,255,0.1)" />
    <!-- Biểu tượng cuốn sách mở -->
    <path d="M-14 -6 C-7 -10 0 -8 0 -4 L0 14 C0 10 -7 8 -14 12 Z" fill="#ffffff" opacity="0.9" />
    <path d="M14 -6 C7 -10 0 -8 0 -4 L0 14 C0 10 7 8 14 12 Z" fill="#ffffff" opacity="0.8" />
  </g>

  <!-- Tên sách chính -->
  <g>
    ${titleSvg}
  </g>

  <!-- Phụ đề / Điểm nhấn -->
  <text x="200" y="415" text-anchor="middle" font-family="'Helvetica Neue', Arial, sans-serif" font-size="13" font-style="italic" fill="rgba(255,255,255,0.85)">${escapeXml(subtitle)}</text>

  <!-- Đường kẻ phân cách -->
  <line x1="120" y1="440" x2="280" y2="440" stroke="rgba(255,255,255,0.3)" stroke-width="1" />

  <!-- Tên tác giả -->
  <text x="200" y="475" text-anchor="middle" font-family="'Helvetica Neue', Arial, sans-serif" font-size="17" font-weight="bold" fill="#FFE082" letter-spacing="1">${escapeXml(book.author.toUpperCase())}</text>

  <!-- Nhà xuất bản -->
  <text x="200" y="530" text-anchor="middle" font-family="'Helvetica Neue', Arial, sans-serif" font-size="12" font-weight="500" fill="rgba(255,255,255,0.7)">${escapeXml(book.publisher)}</text>

  <!-- Hiệu ứng gáy sách bên trái -->
  <rect x="0" y="0" width="22" height="580" fill="url(#spine)" />
</svg>`;
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if ((currentLine + ' ' + word).trim().length <= maxCharsPerLine) {
      currentLine = (currentLine + ' ' + word).trim();
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toSlug(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

// Chạy tạo 200 cuốn sách và ảnh bìa SVG chuẩn đẹp
const coversDir = path.resolve(__dirname, '../../upload/covers');
if (!fs.existsSync(coversDir)) {
  fs.mkdirSync(coversDir, { recursive: true });
}

console.log(`Đang tạo 200 sách và ảnh bìa chất lượng cao...`);

const newBooksList = REAL_BOOKS_200.map((book, idx) => {
  const hash = crypto.createHash('md5').update(book.title + book.author).digest('hex').slice(0, 12);
  const coverFileName = `${hash}.svg`;
  const coverPath = path.join(coversDir, coverFileName);

  // Ghi file SVG bìa sách
  const svgContent = generateSVG(book);
  fs.writeFileSync(coverPath, svgContent, 'utf8');

  let baseSlug = toSlug(book.title);
  if (!baseSlug) baseSlug = `sach-${idx + 1}`;

  return {
    title: book.title,
    author: book.author,
    price: book.price,
    discountPrice: book.discountPrice,
    stock: 50,
    slug: `${baseSlug}-${hash.slice(0, 4)}`,
    description: book.description,
    categorySlug: book.categorySlug,
    coverImage: `/uploads/covers/${coverFileName}`,
    pages: Math.floor(Math.random() * 250) + 180,
    publisher: book.publisher,
    publicationYear: 2022 + (idx % 3)
  };
});

// Lưu vào books.json
const booksJsonPath = path.resolve(__dirname, 'books.json');
fs.writeFileSync(booksJsonPath, JSON.stringify(newBooksList, null, 2), 'utf8');

console.log(`Đã tạo xong ${newBooksList.length} cuốn sách thật và lưu vào books.json!`);
