import fs from 'fs';
import path from 'path';

// Cập nhật chuẩn xác từng cuốn theo đúng bìa thật bạn gửi trong ảnh:
const booksPath = path.resolve(__dirname, 'books.json');
const books = JSON.parse(fs.readFileSync(booksPath, 'utf8'));

books.forEach((b: any) => {
  const cover = b.coverImage || '';

  // 1. Python Cơ Bản - Bùi Việt Hà
  if (cover.includes('OIP (17).webp')) {
    b.title = 'Python Cơ Bản';
    b.author = 'Bùi Việt Hà';
    b.description = 'Giáo trình lập trình Python cơ bản dành cho học sinh, sinh viên và người mới bắt đầu làm quen với lập trình.';
  }

  // 2. Clean Code - A Handbook of Agile Software Craftsmanship
  if (cover.includes('OIP (14).webp')) {
    b.title = 'Clean Code (Mã Sạch)';
    b.author = 'Robert C. Martin (Uncle Bob)';
    b.description = 'A Handbook of Agile Software Craftsmanship - Cuốn sách gối đầu giường về kỹ thuật viết code sạch và tối ưu.';
  }

  // 3. Học Viện Lập Trình Viên STEM
  if (cover.includes('OIP (13).webp')) {
    b.title = 'Học Viện Lập Trình Viên STEM';
    b.author = 'Dan Green';
    b.description = 'Cẩm nang lập trình trực quan, áp phích và mô hình sáng tạo giúp các bạn trẻ tiếp cận công nghệ thông tin.';
  }

  // 4. Điện Toán Đám Mây - Huỳnh Quyết Thắng
  if (cover.includes('OIP (4).jpg')) {
    b.title = 'Giáo Trình Điện Toán Đám Mây';
    b.author = 'Huỳnh Quyết Thắng & Nhóm tác giả';
    b.description = 'Giáo trình chuẩn của Trường Đại học Bách Khoa Hà Nội về kiến trúc hạ tầng và ứng dụng điện toán đám mây.';
    b.publisher = 'NXB Bách Khoa Hà Nội';
  }

  // 5. Hướng Dẫn Thực Hành PowerPoint Từ Cơ Bản Đến Nâng Cao
  if (cover.includes('OIP (7).jpg')) {
    b.title = 'Hướng Dẫn Thực Hành PowerPoint';
    b.author = 'Unica';
    b.description = 'Từ cơ bản đến nâng cao: Thiết kế slide thuyết trình chuyên nghiệp, hiệu ứng chuyển động và kỹ năng trình chiếu đỉnh cao.';
  }

  // 6. Quản Lý Ý Tưởng
  if (cover.includes('canva-trắng-với-đầy-màu-sắc-đường-kẻ-vector-sáng-tạo-sách-bìa-cTrAwD7g5Z8.webp')) {
    b.title = 'Quản Lý Ý Tưởng';
    b.author = 'Nguyễn Ngọc Ngân';
    b.description = 'Đừng để bị choáng ngợp: Những bài tập để tập trung năng lượng sáng tạo và hiện thực hóa các ý tưởng đột phá.';
  }

  // 7. Phân Tích Dữ Liệu Với R - Nguyễn Văn Tuấn
  if (cover.includes('OIP.jpg')) {
    b.title = 'Phân Tích Dữ Liệu Với R';
    b.author = 'GS. Nguyễn Văn Tuấn';
    b.description = 'Phương pháp phân tích số liệu y sinh, kinh tế và khoa học thực nghiệm chuyên sâu với ngôn ngữ lập trình R.';
    b.publisher = 'NXB Tổng Hợp TP.HCM';
  }

  // 8. Điện Toán Đám Mây (Tài liệu chuyên đề)
  if (cover.includes('upload_2024-12-16_9-34-26.png')) {
    b.title = 'Chuyên Đề Điện Toán Đám Mây 2020';
    b.author = 'NXB Bách Khoa Hà Nội';
    b.description = 'Tài liệu nghiên cứu kiến trúc đám mây, bảo mật dữ liệu và mô hình phân tán trong chuyển đổi số.';
    b.publisher = 'NXB Bách Khoa Hà Nội';
  }
});

fs.writeFileSync(booksPath, JSON.stringify(books, null, 2), 'utf8');
console.log('ĐÃ ĐỔI TÊN CHÍNH XÁC KHỚP VỚI ẢNH BÌA!');
