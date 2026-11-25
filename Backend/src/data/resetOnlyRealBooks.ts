import prisma from '../config/prisma';
import fs from 'fs';
import path from 'path';

interface SeedBook {
  title: string;
  slug: string;
  author: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  description?: string | null;
  coverImage?: string | null;
  categorySlug: string;
}

async function cleanAndSeedOnlyRealBooks() {
  console.log('--- ĐANG XÓA TOÀN BỘ SÁCH CŨ TRONG DATABASE ---');
  
  // Xóa các liên kết giỏ hàng và đơn hàng trước để tránh khóa ngoại
  await prisma.cartItem.deleteMany({});
  await prisma.orderItem.deleteMany({});
  
  // Xóa tất cả các cuốn sách cũ trong database
  const deletedBooks = await prisma.book.deleteMany({});
  console.log(`Đã xóa sạch ${deletedBooks.count} cuốn sách cũ trong MySQL!`);

  // Đọc danh sách 39 cuốn sách thật có file ảnh
  const booksPath = path.resolve(__dirname, 'books.json');
  const books: SeedBook[] = JSON.parse(fs.readFileSync(booksPath, 'utf8'));

  const categories = await prisma.category.findMany({
    select: { id: true, slug: true },
  });

  const categoryMap = new Map<string, number>(
    categories.map(c => [c.slug, c.id])
  );

  console.log(`--- ĐANG NẠP ${books.length} CUỐN SÁCH CÓ ẢNH THẬT ---`);

  for (const book of books) {
    const categoryId = categoryMap.get(book.categorySlug);
    if (!categoryId) continue;

    await prisma.book.create({
      data: {
        title: book.title,
        slug: book.slug,
        author: book.author,
        price: book.price,
        discountPrice: book.discountPrice ?? null,
        stock: book.stock,
        description: book.description ?? null,
        coverImage: book.coverImage ?? null,
        categoryId,
      },
    });
  }

  console.log('🎉 THÀNH CÔNG: Cơ sở dữ liệu bây giờ CHỈ CÒN ĐÚNG các cuốn sách có ảnh thật!');
  await prisma.$disconnect();
}

cleanAndSeedOnlyRealBooks().catch(err => {
  console.error('LỖI:', err);
  process.exit(1);
});
