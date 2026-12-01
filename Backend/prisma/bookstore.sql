-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 01, 2026 at 03:27 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `bookstore`
--

-- --------------------------------------------------------

--
-- Table structure for table `auth_sessions`
--

CREATE TABLE `auth_sessions` (
  `id` char(36) NOT NULL,
  `userId` int(11) NOT NULL,
  `expiresAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `auth_sessions`
--

INSERT INTO `auth_sessions` (`id`, `userId`, `expiresAt`) VALUES
('3ceeee59-0c28-448a-83d7-d26f3a1800ae', 5, '2026-11-26 15:19:19.000'),
('6195a8c7-77cc-4526-8898-6f575922cc9a', 5, '2026-11-26 16:46:13.000'),
('6d54b5a3-ae9b-4f56-9f91-6c7b9d4740d1', 5, '2026-11-26 23:51:33.000');

-- --------------------------------------------------------

--
-- Table structure for table `books`
--

CREATE TABLE `books` (
  `id` int(11) NOT NULL,
  `title` varchar(191) NOT NULL,
  `slug` varchar(191) NOT NULL,
  `author` varchar(191) NOT NULL,
  `description` text DEFAULT NULL,
  `price` double NOT NULL,
  `discountPrice` double DEFAULT NULL,
  `stock` int(11) NOT NULL DEFAULT 0,
  `coverImage` varchar(191) DEFAULT NULL,
  `pages` int(11) DEFAULT NULL,
  `publisher` varchar(191) DEFAULT NULL,
  `publicationYear` int(11) DEFAULT NULL,
  `categoryId` int(11) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL,
  `stockVersion` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `books`
--

INSERT INTO `books` (`id`, `title`, `slug`, `author`, `description`, `price`, `discountPrice`, `stock`, `coverImage`, `pages`, `publisher`, `publicationYear`, `categoryId`, `createdAt`, `updatedAt`, `stockVersion`) VALUES
(1577, 'Machine Learning Cơ Bản', 'machine-learning-co-ban', 'Vũ Hữu Tiệp', 'Từ dòng code đầu tiên đến mô hình hiện đại. Cuốn sách gối đầu giường về học máy dành cho người Việt.', 185000, 155000, 45, '/uploads/covers/bia-machine-learning-co-ban-1767553670974.webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.915', '2026-11-25 15:06:31.915', 0),
(1578, 'Blockchain Cơ Bản', 'blockchain-co-ban', 'Daniel Drescher', '25 bước tiếp cận đơn giản dành cho người không có nền tảng kỹ thuật hiểu sâu về công nghệ chuỗi khối.', 135000, 110000, 50, '/uploads/covers/blockchain-co-ban.webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.920', '2026-11-25 15:06:31.920', 0),
(1579, 'Designing Data-Intensive Applications', 'designing-data-intensive-applications', 'Martin Kleppmann & Chris Riccomini', 'Thiết kế hệ thống dữ liệu chuyên sâu: Những ý tưởng lớn đằng sau các hệ thống tin cậy, có khả năng mở rộng cao.', 320000, 275000, 35, '/uploads/covers/designing-data-intensive-applications-2nd-edition-sach-itbook-thiet-ke-he-thong-du-lieu-chuyen-sau-89ebook-martin-kleppmann-chris-riccomini-2026.webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.923', '2026-11-25 15:06:31.923', 0),
(1580, 'Cracking the Coding Interview', 'cracking-the-coding-interview', 'Gayle Laakmann McDowell', '189 câu hỏi lập trình và lời giải chi tiết giúp bạn vượt qua kỳ phỏng vấn tại các tập đoàn công nghệ lớn.', 250000, 210000, 60, '/uploads/covers/cracking_the_coding_interview__1692099673_5235a610_progressive.jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.926', '2026-11-25 15:06:31.926', 0),
(1581, 'Clean Architecture with Python', 'clean-architecture-with-python', 'Sam Keen', 'Ứng dụng kiến trúc sạch vào Python để xây dựng hệ thống phần mềm mở rộng, dễ bảo trì và linh hoạt.', 195000, 165000, 40, '/uploads/covers/71ls6gl3ogl-sy522.webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.930', '2026-11-25 15:06:31.930', 0),
(1582, 'Storytelling with Data', 'storytelling-with-data', 'Cole Nussbaumer Knaflic', 'Nghệ thuật kể chuyện qua dữ liệu: Hướng dẫn trực quan hóa dữ liệu kinh doanh hiệu quả cho mọi chuyên gia.', 175000, 145000, 55, '/uploads/covers/2d3f54-e9eafa8b541441f0a74c806eb6fc488fmv2-1749731939363.webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.933', '2026-11-25 15:06:31.933', 0),
(1583, 'Code Dạo Ký Sự', 'code-dao-ky-su', 'Phạm Huy Hoàng', 'Lập trình viên đâu phải chỉ biết code: Chia sẻ thực tế, hài hước và hữu ích về nghề lập trình từ blogger Tôi Đi Code Dạo.', 125000, 99000, 80, '/uploads/covers/OIP (12).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.937', '2026-11-25 15:06:31.937', 0),
(1584, 'Deep Learning - Tầng Các Mô Hình Sâu', 'deep-learning-tang-cac-mo-hinh-sau', 'Ian Goodfellow, Yoshua Bengio, Aaron Courville', 'Cuốn kinh thánh về học sâu từ ba nhà khoa học tiên phong hàng đầu thế giới về trí tuệ nhân tạo.', 290000, 245000, 30, '/uploads/covers/OIP (2).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.940', '2026-11-25 15:06:31.940', 0),
(1585, 'Building Microservices - Thiết Kế Hệ Thống Tinh Vi', 'building-microservices-thiet-ke-he-thong', 'Sam Newman', 'Các nguyên lý, mô hình chia tách dịch vụ nhỏ và triển khai kiến trúc microservices trong thực tế.', 220000, 185000, 40, '/uploads/covers/OIP (6).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.943', '2026-11-25 15:06:31.943', 0),
(1586, 'The DevOps Handbook', 'the-devops-handbook', 'Gene Kim, Jez Humble, Patrick Debois, John Willis', 'Cách thức xây dựng sự nhanh nhạy, độ tin cậy và an ninh mạng mang đẳng cấp thế giới cho tổ chức công nghệ.', 240000, 199000, 45, '/uploads/covers/OIP (5).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.946', '2026-11-25 15:06:31.946', 0),
(1587, 'The Kubernetes Book', 'the-kubernetes-book', 'Nigel Poulton & Pushkar Joglekar', 'Chỉ dẫn thực hành điều phối container với Kubernetes từ cơ bản đến nâng cao trên môi trường production.', 190000, 155000, 50, '/uploads/covers/OIP (4).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.949', '2026-11-25 15:06:31.949', 0),
(1588, 'Refactoring - Cải Thiện Thiết Kế Mã Nguồn Hiện Có', 'refactoring-improving-design-existing-code', 'Martin Fowler & Kent Beck', 'Các kỹ thuật tái cấu trúc mã nguồn, loại bỏ mùi mã (code smell) và nâng cao chất lượng phần mềm.', 260000, 215000, 35, '/uploads/covers/OIP (11).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.952', '2026-11-25 15:06:31.952', 0),
(1589, 'Don\'t Make Me Think - Đừng Bắt Tôi Suy Nghĩ', 'dont-make-me-think-steve-krug', 'Steve Krug', 'Triết lý thiết kế web và khả năng sử dụng (usability) kinh điển dành cho lập trình viên và designer.', 145000, 119000, 70, '/uploads/covers/OIP.webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.956', '2026-11-25 15:06:31.956', 0),
(1590, 'Giáo Trình Cấu Trúc Dữ Liệu Và Thuật Toán', 'giao-trinh-cau-truc-du-lieu-va-thuat-toan', 'Nguyễn Đức Nghĩa', 'Giáo trình chuẩn mực của Đại học Bách Khoa Hà Nội về giải thuật và cấu trúc dữ liệu nền tảng cho lập trình.', 110000, 89000, 65, '/uploads/covers/OIP (3).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.959', '2026-11-25 15:06:31.959', 0),
(1591, 'Giáo Trình Cơ Sở Dữ Liệu UIT', 'giao-trinh-co-so-du-lieu-uit', 'Nguyễn Đăng Tỵ & Đỗ Phúc', 'Giáo trình đào tạo của Trường Đại học Công nghệ Thông tin ĐHQG TP.HCM về mô hình quan hệ và SQL.', 115000, 92000, 55, '/uploads/covers/OIP (1).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.962', '2026-11-25 15:06:31.962', 0),
(1592, 'Giáo Trình Cơ Sở Dữ Liệu UIT (Bìa Mới)', 'giao-trinh-co-so-du-lieu-uit-bia-moi', 'Nguyễn Đăng Tỵ & Đỗ Phúc', 'Ấn bản cập nhật mới nhất cho sinh viên ngành Công nghệ thông tin và Hệ thống thông tin.', 120000, 95000, 50, '/uploads/covers/OIP (7).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.965', '2026-11-25 15:06:31.965', 0),
(1593, 'Software Testing - Kiểm Thử Phần Mềm', 'software-testing-kiem-thu-phan-mem', 'Dương Hữu Thành', 'Giáo trình khoa CNTT Trường Đại học Mở TP.HCM về quy trình kiểm thử hộp đen, hộp trắng và tự động hóa kiểm thử.', 135000, 110000, 45, '/uploads/covers/OIP (3).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.969', '2026-11-25 15:06:31.969', 0),
(1594, 'Behind the Cloud - Bí Mật Phía Sau Điện Toán Đám Mây', 'behind-the-cloud-bi-mat-dien-toan-dam-may', 'Marc Benioff & Carlye Adler', 'Chiến lược của Salesforce.com biến một ý tưởng thành ngành công nghiệp phần mềm SaaS tỷ đô lớn nhất thế giới.', 165000, 135000, 40, '/uploads/covers/OIP (8).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.972', '2026-11-25 15:06:31.972', 0),
(1595, 'Tài Liệu Đào Tạo Hacker Mũ Trắng Athena (AEH)', 'tai-lieu-dao-tao-hacker-mu-trang-athena', 'Trung Tâm An Ninh Mạng Athena', 'Athena Ethical Hacker 2nd Edition: Kỹ thuật kiểm thử bảo mật, rà quét lỗ hổng và phòng thủ mạng doanh nghiệp.', 195000, 160000, 35, '/uploads/covers/OIP (8).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.975', '2026-11-25 15:06:31.975', 0),
(1596, 'An Ninh Mạng Và An Toàn Hệ Thống', 'an-ninh-mang-va-an-toan-he-thong', 'PGS.TS. Trần Văn Hòa', 'Nghiên cứu chuyên sâu về an toàn không gian mạng, phòng chống tấn công DDoS và chính sách bảo mật thông tin.', 155000, 125000, 50, '/uploads/covers/OIP (9).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.979', '2026-11-25 15:06:31.979', 0),
(1597, 'Giáo Trình Nhập Môn Trí Tuệ Nhân Tạo', 'giao-trinh-nhap-mon-tri-tue-nhan-tao', 'PGS.TS. Vũ Minh Phương', 'Giáo trình chính thống của Học viện Công nghệ Bưu chính Viễn thông về giải thuật tìm kiếm, logic và mạng nơ-ron.', 140000, 115000, 45, '/uploads/covers/OIP (10).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.982', '2026-11-25 15:06:31.982', 0),
(1598, 'JavaScript: The Definitive Guide', 'javascript-the-definitive-guide', 'David Flanagan', 'Cuốn cẩm nang toàn thư đầy đủ và uy tín nhất thế giới về ngôn ngữ JavaScript dành cho lập trình viên web.', 280000, 235000, 40, '/uploads/covers/OIP (19).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.986', '2026-11-25 15:06:31.986', 0),
(1599, 'Eloquent JavaScript (Third Edition)', 'eloquent-javascript-third-edition', 'Marijn Haverbeke', 'Học tư duy lập trình hiện đại với JavaScript thông qua các bài thực hành và dự án trực quan sinh động.', 175000, 142000, 50, '/uploads/covers/OIP (6).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.990', '2026-11-25 15:06:31.990', 0),
(1600, 'Beginning Flutter: A Hands On Guide', 'beginning-flutter-hands-on-guide', 'Marco L. Napoli', 'Xây dựng ứng dụng di động đa nền tảng tuyệt đẹp cho cả iOS và Android với Flutter và ngôn ngữ Dart.', 195000, 159000, 45, '/uploads/covers/OIP (1).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.993', '2026-11-25 15:06:31.993', 0),
(1601, 'Bảo Mật Nhập Môn Cho Developer', 'bao-mat-nhap-mon-cho-developer', 'Phạm Huy Hoàng', 'Những nguyên tắc bảo mật tối cần thiết dành cho lập trình viên để tránh các lỗi hổng SQL Injection, XSS, CSRF.', 135000, 110000, 60, '/uploads/covers/OIP (20).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:31.997', '2026-11-25 15:06:31.997', 0),
(1602, 'Redux Và React.js Qua Bài Tập Thực Hành', 'redux-va-reactjs-qua-bai-tap-thuc-hanh', 'Nguyễn Văn A', 'Làm chủ kiến trúc quản lý luồng dữ liệu một chiều của Redux kết hợp cùng thư viện React.js.', 125000, 99000, 55, '/uploads/covers/OIP (2).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.000', '2026-11-25 15:06:32.000', 0),
(1603, 'Giáo Trình Phát Triển Ứng Dụng Thiết Bị Di Động', 'giao-trinh-phat-trien-ung-dung-di-dong', 'Bộ Môn Công Nghệ Phần Mềm', 'Giáo trình đào tạo kỹ sư phát triển phần mềm di động trên hệ điều hành Android và iOS.', 120000, 95000, 50, '/uploads/covers/OIP (18).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.004', '2026-11-25 15:06:32.004', 0),
(1604, 'Lập Trình Hướng Đối Tượng OOP', 'lap-trinh-huong-doi-tuong-oop', 'Khoa CNTT Bách Khoa', '4 tính chất cốt lõi: Tính đóng gói, Kế thừa, Đa hình và Trừu tượng áp dụng vào kiến trúc phần mềm.', 115000, 92000, 60, '/uploads/covers/OIP (5).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.008', '2026-11-25 15:06:32.008', 0),
(1605, 'Phát Triển Phần Mềm Mã Nguồn Mở Và Ứng Dụng', 'phat-trien-phan-mem-ma-nguon-mo', 'Nhiều Tác Giả', 'Nguyên tắc vận hành, giấy phép bản quyền và ứng dụng các dự án Open Source vào doanh nghiệp.', 125000, 98000, 45, '/uploads/covers/OIP (16).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.011', '2026-11-25 15:06:32.011', 0),
(1606, 'Cẩm Nang Thiết Kế Cho Người Không Chuyên', 'the-non-designers-design-book', 'Robin Williams', 'The Non-Designer\'s Design Book: 4 nguyên tắc vàng Tương phản, Lặp lại, Căn lề, Gần gũi để làm đẹp mọi giao diện.', 130000, 105000, 55, '/uploads/covers/OIP (21).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.015', '2026-11-25 15:06:32.015', 0),
(1607, 'Bố Cục Và Typography Cho Người Mới Bắt Đầu', 'bo-cuc-va-typography-cho-nguoi-moi-bat-dau', 'Cengage Learning', 'Nghệ thuật sắp đặt con chữ và bố cục lưới (Grid Layout) tạo trải nghiệm đọc trực quan và cuốn hút.', 110000, 88000, 50, '/uploads/covers/OIP (15).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.019', '2026-11-25 15:06:32.019', 0),
(1608, 'Chuyên Đề Điện Toán Đám Mây 2020', 'dien-toan-dam-may-cloud-computing', 'NXB Bách Khoa Hà Nội', 'Tài liệu nghiên cứu kiến trúc đám mây, bảo mật dữ liệu và mô hình phân tán trong chuyển đổi số.', 145000, 118000, 40, '/uploads/covers/upload_2024-12-16_9-34-26.png', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.022', '2026-11-25 15:06:32.022', 0),
(1609, 'Phân Tích Dữ Liệu Với R', 'phan-tich-du-lieu-voi-r-nguyen-van-tuan', 'GS. Nguyễn Văn Tuấn', 'Phương pháp phân tích số liệu y sinh, kinh tế và khoa học thực nghiệm chuyên sâu với ngôn ngữ lập trình R.', 165000, 135000, 45, '/uploads/covers/OIP.jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.026', '2026-11-25 15:06:32.026', 0),
(1610, 'Quản Lý Ý Tưởng', 'dung-de-bi-choang-ngop-boi-y-tuong', 'Nguyễn Ngọc Ngân', 'Đừng để bị choáng ngợp: Những bài tập để tập trung năng lượng sáng tạo và hiện thực hóa các ý tưởng đột phá.', 115000, 92000, 50, '/uploads/covers/canva-trắng-với-đầy-màu-sắc-đường-kẻ-vector-sáng-tạo-sách-bìa-cTrAwD7g5Z8.webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.029', '2026-11-25 15:06:32.029', 0),
(1611, 'Hướng Dẫn Thực Hành PowerPoint', 'huong-dan-lap-trinh-thuc-hanh-can-ban', 'Unica', 'Từ cơ bản đến nâng cao: Thiết kế slide thuyết trình chuyên nghiệp, hiệu ứng chuyển động và kỹ năng trình chiếu đỉnh cao.', 99000, 79000, 60, '/uploads/covers/OIP (7).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.032', '2026-11-25 15:06:32.032', 0),
(1612, 'Giáo Trình Điện Toán Đám Mây', 'hoc-may-va-ai-ung-dung', 'Huỳnh Quyết Thắng & Nhóm tác giả', 'Giáo trình chuẩn của Trường Đại học Bách Khoa Hà Nội về kiến trúc hạ tầng và ứng dụng điện toán đám mây.', 150000, 120000, 45, '/uploads/covers/OIP (4).jpg', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.035', '2026-11-25 15:06:32.035', 0),
(1613, 'Học Viện Lập Trình Viên STEM', 'lap-trinh-vien-stem-khoi-dau-sang-tao', 'Dan Green', 'Cẩm nang lập trình trực quan, áp phích và mô hình sáng tạo giúp các bạn trẻ tiếp cận công nghệ thông tin.', 105000, 85000, 55, '/uploads/covers/OIP (13).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.038', '2026-11-25 15:06:32.038', 0),
(1614, 'Clean Code (Mã Sạch)', 'cam-nang-ky-thuat-lap-trinh-chuyen-sau', 'Robert C. Martin (Uncle Bob)', 'A Handbook of Agile Software Craftsmanship - Cuốn sách gối đầu giường về kỹ thuật viết code sạch và tối ưu.', 180000, 145000, 40, '/uploads/covers/OIP (14).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.042', '2026-11-25 15:06:32.042', 0),
(1615, 'Python Cơ Bản', 'kien-truc-may-tinh-va-he-dieu-hanh', 'Bùi Việt Hà', 'Giáo trình lập trình Python cơ bản dành cho học sinh, sinh viên và người mới bắt đầu làm quen với lập trình.', 130000, 105000, 50, '/uploads/covers/OIP (17).webp', NULL, NULL, NULL, 8, '2026-11-25 15:06:32.046', '2026-11-25 15:06:32.046', 0),
(1616, 'Tâm Lý Học Về Tiền', 'tam-ly-hoc-ve-tien-kns', 'Morgan Housel', 'Những bí mật về tham vọng, thịnh vượng và hạnh phúc. Quản lý tiền bạc phụ thuộc vào hành vi chứ không phải trí thông minh.', 139000, 109000, 50, '/uploads/covers/1.webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.666', '2026-11-25 15:16:21.666', 0),
(1617, 'Nói Chuyện Là Bản Năng, Giữ Miệng Là Tu Dưỡng, Im Lặng Là Trí Tuệ', 'noi-chuyen-la-ban-nang-giu-mieng-la-tu-duong', 'Trương Tiếu Hằng', 'Nghệ thuật làm chủ lời ăn tiếng nói, biết khi nào nên nói và khi nào nên im lặng để đạt được thành công bền vững.', 110000, 88000, 60, '/uploads/covers/20240405_t7A98u47QQ.jpeg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.672', '2026-11-25 15:16:21.672', 0),
(1618, 'Hiểu Về Trái Tim', 'hieu-ve-trai-tim-minh-niem', 'Thầy Minh Niệm', 'Nghệ thuật sống hạnh phúc, chuyển hóa những nỗi đau tâm hồn và nuôi dưỡng tình yêu thương chân thật.', 145000, 119000, 75, '/uploads/covers/hieu_ve_trai_tim_b628a3171c5b41629269feb6b07b5f5e.webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.678', '2026-11-25 15:16:21.678', 0),
(1619, 'Chiến Thắng Con Quỷ Trong Bạn (Outwitting the Devil)', 'chien-thang-con-quy-trong-ban', 'Napoleon Hill', 'Một cuộc đấu trí giành lấy bí mật của tự do và thành công, bẻ gãy thói quen buông trôi và nỗi sợ hãi.', 125000, 99000, 55, '/uploads/covers/dda57a5b-7ddf-4e16-af53-73ef6094f9f2_04471bde4f2247f9b51ac9977c33608e_master.webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.683', '2026-11-25 15:16:21.683', 0),
(1620, 'Đời Thay Đổi Khi Chúng Ta Thay Đổi (Being a Happy Teenager)', 'doi-thay-doi-khi-chung-ta-thay-doi-andrew', 'Andrew Matthews', 'Tác phẩm bán hàng triệu bản trên thế giới dạy cách làm chủ cảm xúc, vượt qua áp lực và sống lạc quan mỗi ngày.', 85000, 68000, 80, '/uploads/covers/a0dbc3cf-bfd9-4dee-bec2-c45e67d13b57_31f4d62be9224340be2db34b8019cd2f_master.jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.688', '2026-11-25 15:16:21.688', 0),
(1621, 'Người Giàu Có Nhất Thành Babylon', 'nguoi-giau-co-nhat-thanh-babylon', 'George S. Clason', 'Những nguyên lý tài chính bất hủ thời cổ đại Babylon giúp bạn tiết kiệm, đầu tư và giữ gìn của cải trọn đời.', 95000, 76000, 70, '/uploads/covers/OIP (10).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.694', '2026-11-25 15:16:21.694', 0),
(1622, 'Đọc Vị Bất Kỳ Ai - Để Không Bị Lừa Dối', 'doc-vi-bat-ky-ai-lieberman', 'TS. David J. Lieberman', 'Phương pháp tâm lý học ứng dụng giúp bạn thấu hiểu động cơ và suy nghĩ thật của người đối diện trong vài phút.', 89000, 72000, 65, '/uploads/covers/OIP (11).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.707', '2026-11-25 15:16:21.707', 0),
(1623, 'Lối Sống Tối Giản Của Người Nhật', 'loi-song-toi-gian-cua-nguoi-nhat', 'Sasaki Fumio', 'Vứt bớt những đồ đạc thừa thãi để dọn dẹp không gian sống và tìm lại sự thanh thản, tự do trong tâm trí.', 99000, 79000, 60, '/uploads/covers/OIP (11).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.715', '2026-11-25 15:16:21.715', 0),
(1624, 'Cân Bằng Cảm Xúc Cả Lúc Bão Giông', 'can-bang-cam-xuc-ca-luc-bao-giong', 'Richard Nicholls', 'Chỉ dẫn khoa học giúp bạn chế ngự lo âu, xua tan căng thẳng và giữ vững sự bình tâm trước sóng gió cuộc đời.', 115000, 92000, 55, '/uploads/covers/OIP (12).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.721', '2026-11-25 15:16:21.721', 0),
(1625, 'Cà Phê Cùng Tony', 'ca-phe-cung-tony', 'Tony Buổi Sáng', 'Tập bài viết truyền cảm hứng khởi nghiệp, rèn luyện nhân cách và tính tự lập dành cho giới trẻ Việt Nam.', 80000, 65000, 90, '/uploads/covers/OIP (13).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.726', '2026-11-25 15:16:21.726', 0),
(1626, 'Cà Phê Cùng Tony (Bìa Khác)', 'ca-phe-cung-tony-bia-khac', 'Tony Buổi Sáng', 'Phiên bản bìa khác của tập tản văn truyền cảm hứng khởi nghiệp, rèn luyện nhân cách và tính tự lập.', 85000, 68000, 85, '/uploads/covers/OIP (9).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.731', '2026-11-25 15:16:21.731', 0),
(1627, 'Cẩm Nang Sinh Tồn (SAS Survival Handbook)', 'sas-survival-handbook-sinh-ton', 'John \'Lofty\' Wiseman', 'Hướng dẫn tối thượng về kỹ năng sinh tồn trong mọi môi trường hiểm trở từ cựu huấn luyện viên đặc nhiệm SAS.', 195000, 159000, 40, '/uploads/covers/OIP (15).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.736', '2026-11-25 15:16:21.736', 0),
(1628, 'Nghệ Thuật Giao Tiếp Để Thành Công', 'nghe-thuat-giao-tiep-de-thanh-cong', 'Leil Lowndes', 'Những bí quyết thực tế giúp giao tiếp tự tin, tạo thiện cảm và xây dựng quan hệ trong công việc lẫn cuộc sống.', 110000, 85000, 75, '/uploads/covers/OIP (2).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.743', '2026-11-25 15:16:21.743', 0),
(1629, 'Thay Đổi Tí Hon, Hiệu Quả Bất Ngờ (Atomic Habits)', 'atomic-habits-james-clear-kns', 'James Clear', 'Bỏ thói quen xấu, tạo thói quen tốt mỗi ngày 1% mang lại kết quả phi thường cho sự nghiệp và cuộc đời.', 179000, 145000, 70, '/uploads/covers/OIP (3).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.748', '2026-11-25 15:16:21.748', 0),
(1630, '7 Thói Quen Hiệu Quả (7 Habits)', '7-thoi-quen-hieu-qua-covey', 'Stephen R. Covey', 'Hệ thống nguyên tắc nền tảng giúp nâng cao năng lực bản thân và kiến tạo thành công bền vững.', 165000, 135000, 65, '/uploads/covers/OIP (4).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.753', '2026-11-25 15:16:21.753', 0),
(1631, 'Sức Mạnh Của Thói Quen (The Power of Habit)', 'suc-manh-cua-thoi-quen-charles', 'Charles Duhigg', 'Giải mã cơ chế vòng lặp thói quen trong não bộ và phương pháp thay đổi hành vi cá nhân triệt để.', 140000, 112000, 60, '/uploads/covers/OIP (4).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.758', '2026-11-25 15:16:21.758', 0),
(1632, 'Thuật Quản Lý Thời Gian', 'thuat-quan-ly-thoi-gian-brian-tracy', 'Brian Tracy', '21 nguyên tắc tối ưu hóa thời gian giúp tăng gấp đôi năng suất làm việc và cân bằng cuộc sống.', 85000, 68000, 80, '/uploads/covers/OIP (5).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.762', '2026-11-25 15:16:21.762', 0),
(1633, 'Để Hiệu Quả Trong Công Việc (Eat That Frog!)', 'de-hieu-qua-trong-cong-viec-eat-that-frog', 'Brian Tracy', '21 phương pháp tuyệt vời để ngừng trì hoãn và hoàn thành công việc lớn nhất ngay từ đầu ngày.', 79000, 63000, 85, '/uploads/covers/OIP (5).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.767', '2026-11-25 15:16:21.767', 0),
(1634, 'Deep Work - Làm Ra Làm, Chơi Ra Chơi', 'deep-work-cal-newport-kns', 'Cal Newport', 'Rèn luyện sự tập trung sâu trong một thế giới tràn ngập phiền nhiễu từ mạng xã hội và thông báo điện thoại.', 135000, 108000, 60, '/uploads/covers/OIP (6).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.774', '2026-11-25 15:16:21.774', 0),
(1635, 'Dám Bị Ghét', 'dam-bi-ghet-kns', 'Kishimi Ichiro & Koga Fumitake', 'Dũng khí để sống cuộc đời của chính mình, không sống vì kỳ vọng của người khác theo tâm lý học Adler.', 105000, 82000, 75, '/uploads/covers/OIP (6).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.780', '2026-11-25 15:16:21.780', 0),
(1636, 'Nhà Giả Kim (Bản Đặc Biệt)', 'nha-gia-kim-kns', 'Paulo Coelho', 'Khi bạn khao khát một điều gì đó, cả vũ trụ sẽ hợp lực giúp bạn đạt được điều đó.', 89000, 69000, 100, '/uploads/covers/OIP (7).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.785', '2026-11-25 15:16:21.785', 0),
(1637, 'Giận', 'gian-thich-nhat-hanh', 'Thích Nhất Hạnh', 'Thích Nhất Hạnh chia sẻ cách nhận diện, ôm ấp và chuyển hóa cơn giận bằng chánh niệm và lòng từ bi.', 92000, 74000, 70, '/uploads/covers/OIP (7).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.791', '2026-11-25 15:16:21.791', 0),
(1638, 'Quẳng Gánh Lo Đi Và Vui Sống', 'quang-ganh-lo-di-va-vui-song-kns', 'Dale Carnegie', 'Kinh điển thế giới về nghệ thuật vượt qua căng thẳng, lo âu để sống an vui và hạnh phúc trọn vẹn.', 95000, 75000, 80, '/uploads/covers/OIP (8).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.796', '2026-11-25 15:16:21.796', 0),
(1639, 'Đánh Thức Con Người Phi Thường Trong Bạn', 'danh-thuc-con-nguoi-phi-thuong-trong-ban', 'Anthony Robbins', 'Làm chủ số mệnh, khơi dậy nguồn năng lượng tiềm ẩn và làm chủ cảm xúc, tài chính, thể chất.', 168000, 135000, 50, '/uploads/covers/OIP (9).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.802', '2026-11-25 15:16:21.802', 0),
(1640, 'Khéo Ăn Nói Sẽ Có Được Thiên Hạ', 'kheo-an-noi-se-co-duoc-thien-ha-kns', 'Trác Nhã', 'Nghệ thuật giao tiếp tinh tế, chạm tới trái tim người nghe và tạo dựng các mối quan hệ thâm giao bền chặt.', 88000, 69000, 65, '/uploads/covers/OIP.jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.809', '2026-11-25 15:16:21.809', 0),
(1641, 'Cha Giàu Cha Nghèo (Rich Dad Poor Dad)', 'cha-giau-cha-ngheo-kns', 'Robert T. Kiyosaki', 'Những bài học tài chính thực tế mà người giàu dạy cho con cái nhưng trường học không hề dạy.', 125000, 99000, 85, '/uploads/covers/rich_dad_poor_dad_by_robert_t__1795325107_1da893db_progressive.jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.817', '2026-11-25 15:16:21.817', 0),
(1642, 'Tuần Làm Việc 4 Giờ (The 4-Hour Workweek)', 'tuan-lam-viec-4-gio-tim-ferriss', 'Timothy Ferriss', 'Bí quyết thoát khỏi vòng quay 9-to-5, tự động hóa thu nhập và tận hưởng cuộc sống tự do ở bất kỳ đâu.', 155000, 125000, 50, '/uploads/covers/sach-the-4-hour-workweek-cua-tac-gia-timothy-ferriss.jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.823', '2026-11-25 15:16:21.823', 0),
(1643, 'Trí Tuệ Cảm Xúc (Emotional Intelligence)', 'tri-tue-cam-xuc-daniel-goleman-kns', 'Daniel Goleman', 'Tại sao EQ lại quan trọng hơn cả IQ và cách rèn luyện chỉ số cảm xúc để đạt được đỉnh cao thành công.', 165000, 132000, 55, '/uploads/covers/vn-11134207-7r98o-lzshpiimzhr5fa.jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.830', '2026-11-25 15:16:21.830', 0),
(1644, 'Nghệ Thuật Từ Chối (Cách Nói Không)', 'nghe-thuat-tu-choi-cach-noi-khong', 'Damon Zahariades', 'Cách nói Không mà không cảm thấy tội lỗi, bảo vệ thời gian và ranh giới cá nhân của chính bạn.', 79000, 62000, 75, '/uploads/covers/OIP (2).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.837', '2026-11-25 15:16:21.837', 0),
(1645, 'Thiên Tài Bên Trái, Kẻ Điên Bên Phải', 'thien-tai-ben-trai-ke-dien-ben-phai', 'Cao Minh', 'Tập ghi chép các cuộc trò chuyện sâu sắc với những bệnh nhân tâm thần dưới góc nhìn triết học và tâm lý.', 145000, 119000, 65, '/uploads/covers/OIP (16).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.844', '2026-11-25 15:16:21.844', 0),
(1646, 'Nói Chuyện Là Bản Năng, Giữ Miệng Là Tu Dưỡng, Im Lặng Là Trí Tuệ', 'noi-chuyen-la-ban-nang-ban-bia-khac', 'Trương Tiếu Hằng', 'Gợi ý cách lựa chọn lời nói, biết lắng nghe và giữ im lặng đúng lúc trong giao tiếp.', 99000, 79000, 70, '/uploads/covers/OIP (1).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.851', '2026-11-25 15:16:21.851', 0),
(1647, 'Tuổi Trẻ Đáng Giá Bao Nhiêu?', 'tuoi-tre-dang-gia-bao-nhieu-rosie-nguyen', 'Rosie Nguyễn', 'Những chia sẻ về học tập, trải nghiệm và khám phá bản thân dành cho người trẻ.', 115000, 92000, 60, '/uploads/covers/32521178.jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.865', '2026-11-25 15:16:21.865', 0),
(1648, 'Nghệ Thuật Lắng Nghe', 'nghe-thuat-lang-nghe-michael-nichols', 'Michael P. Nichols', 'Tìm hiểu cách lắng nghe sâu sắc để thấu hiểu người khác và cải thiện các mối quan hệ.', 85000, 68000, 80, '/uploads/covers/OIP (1).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.879', '2026-11-25 15:16:21.879', 0),
(1649, 'Dám Hạnh Phúc', 'dam-hanh-phuc-kishimi-koga', 'Kishimi Ichiro & Koga Fumitake', 'Cuộc đối thoại về dũng khí sống tự do, vượt qua mặc cảm và tìm kiếm hạnh phúc của chính mình.', 92000, 74000, 65, '/uploads/covers/OIP (10).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.890', '2026-11-25 15:16:21.890', 0),
(1650, 'Nghệ Thuật Tinh Tế Của Việc Không Quan Tâm', 'nghe-thuat-tinh-te-cua-viec-khong-quan-tam', 'Mark Manson', 'Góc nhìn thẳng thắn về việc chọn điều đáng quan tâm và sống theo những giá trị của bản thân.', 75000, 59000, 90, '/uploads/covers/OIP (14).jpg', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.901', '2026-11-25 15:16:21.901', 0),
(1651, 'Đắc Nhân Tâm Trong Kỷ Nguyên Số', 'dac-nhan-tam-ky-nguyen-so', 'Dale Carnegie Associates', 'Ứng dụng nghệ thuật thu phục lòng người vào môi trường mạng xã hội và giao tiếp online hiện đại.', 110000, 88000, 85, '/uploads/covers/OIP (22).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.908', '2026-11-25 15:16:21.908', 0),
(1652, 'Giao Tiếp Bất Kỳ Ai', 'giao-tiep-bat-ky-ai', 'Jo Condrill & Bennie Bough', 'Những cách thực hành giúp nâng cao kỹ năng giao tiếp và trò chuyện tự tin hơn.', 70000, 55000, 70, '/uploads/covers/OIP (3).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.914', '2026-11-25 15:16:21.914', 0),
(1653, 'Không Diệt Không Sinh Đừng Sợ Hãi', 'khong-diet-khong-sinh-dung-so-hai', 'Thích Nhất Hạnh', 'Những chiêm nghiệm về sự sống, cái chết và cách nuôi dưỡng bình an trước mất mát.', 88000, 70000, 75, '/uploads/covers/OIP (8).webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.920', '2026-11-25 15:16:21.920', 0),
(1654, 'Sức Mạnh Của Ngôn Từ', 'suc-manh-cua-ngon-tu-don-gabor', 'Don Gabor', 'Nghệ thuật trò chuyện tự tin, làm quen và mở rộng quan hệ trong cả công việc lẫn tình cảm.', 99000, 79000, 65, '/uploads/covers/OIP.webp', NULL, NULL, NULL, 2, '2026-11-25 15:16:21.925', '2026-11-25 15:16:21.925', 0),
(1655, 'Bản Chất Của Dối Trá', 'ban-chat-cua-doi-tra', 'Dan Ariely', 'Dan Ariely khám phá cách con người tự hợp lý hóa những hành vi không trung thực trong đời sống thường ngày.', 119000, 99000, 45, '/uploads/covers/tam-ly-ban-chat-cua-doi-tra.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.942', '2026-11-25 15:56:53.417', 0),
(1656, 'Tâm Lý Học Đám Đông', 'tam-ly-hoc-dam-dong', 'Gustave Le Bon', 'Tác phẩm kinh điển phân tích hành vi, cảm xúc và sức ảnh hưởng của tâm lý tập thể.', 95000, 78000, 55, '/uploads/covers/tam-ly-tam-ly-hoc-dam-dong.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.955', '2026-11-25 15:56:53.417', 0),
(1657, 'Những Đòn Tâm Lý Trong Thuyết Phục', 'nhung-don-tam-ly-trong-thuyet-phuc', 'Robert B. Cialdini', 'Giới thiệu những nguyên tắc ảnh hưởng và thuyết phục được nghiên cứu trong tâm lý học.', 149000, 125000, 50, '/uploads/covers/tam-ly-nhung-don-tam-ly-trong-thuyet-phuc.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.960', '2026-11-25 15:56:53.417', 0),
(1658, 'Tư Duy Nhanh Và Chậm', 'tu-duy-nhanh-va-cham', 'Daniel Kahneman', 'Khám phá hai hệ thống tư duy ảnh hưởng đến phán đoán, lựa chọn và quyết định của chúng ta.', 169000, 139000, 40, '/uploads/covers/tam-ly-tu-duy-nhanh-va-cham.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.967', '2026-11-25 15:56:53.417', 0),
(1659, 'Sức Mạnh Tiềm Thức', 'suc-manh-tiem-thuc', 'Joseph Murphy', 'Tác giả trình bày góc nhìn của mình về tiềm thức và cách suy nghĩ tác động đến đời sống.', 99000, 79000, 65, '/uploads/covers/tam-ly-suc-manh-tiem-thuc.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.972', '2026-11-25 15:56:53.417', 0),
(1660, 'Dám Bị Ghét', 'dam-bi-ghet-tam-ly', 'Kishimi Ichiro & Koga Fumitake', 'Đối thoại về tâm lý học Adler, tự do cá nhân và cách sống không bị chi phối bởi kỳ vọng.', 105000, 85000, 60, '/uploads/covers/tam-ly-dam-bi-ghet-tam-ly.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.980', '2026-11-25 15:56:53.417', 0),
(1661, 'The Body Keeps the Score', 'co-the-ghi-nho-moi-dieu', 'Bessel van der Kolk', 'Tìm hiểu tác động của sang chấn lên não bộ và cơ thể qua góc nhìn của một bác sĩ tâm thần.', 249000, 215000, 35, '/uploads/covers/tam-ly-the-body-keeps-the-score.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.986', '2026-11-25 15:56:53.417', 0),
(1662, 'Hiểu Về Trái Tim', 'hieu-ve-trai-tim-tam-ly', 'Minh Niệm', 'Những chia sẻ về cảm xúc và đời sống nội tâm, khuyến khích sự thấu hiểu và lòng từ bi.', 145000, 119000, 75, '/uploads/covers/tam-ly-hieu-ve-trai-tim.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.991', '2026-11-25 15:56:53.417', 0),
(1663, 'Homecoming', 'hoi-sinh-dua-tre-ben-trong-ban', 'John Bradshaw', 'Tìm hiểu những ảnh hưởng của trải nghiệm tuổi thơ và hành trình chăm sóc phần trẻ thơ bên trong.', 159000, 132000, 45, '/uploads/covers/tam-ly-homecoming.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:50.996', '2026-11-25 15:56:53.417', 0),
(1664, 'Trí Tuệ Xúc Cảm', 'tri-tue-xuc-cam-goleman', 'Daniel Goleman', 'Một góc nhìn về trí tuệ cảm xúc và vai trò của cảm xúc trong học tập, công việc và các mối quan hệ.', 135000, 110000, 55, '/uploads/covers/tam-ly-tri-tue-xuc-cam.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.002', '2026-11-25 15:56:53.417', 0),
(1665, 'Man\'s Search for Meaning', 'di-tim-le-song', 'Viktor E. Frankl', 'Hồi ký và suy ngẫm của Viktor Frankl về ý nghĩa cuộc sống trong những hoàn cảnh khắc nghiệt.', 89000, 72000, 70, '/uploads/covers/tam-ly-mans-search-for-meaning.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.010', '2026-11-25 15:56:53.417', 0),
(1666, 'Hướng Nội', 'huong-noi-susan-cain', 'Susan Cain', 'Khám phá những thế mạnh và trải nghiệm của người hướng nội trong một xã hội đề cao sự hướng ngoại.', 139000, 115000, 50, '/uploads/covers/tam-ly-huong-noi.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.014', '2026-11-25 15:56:53.417', 0),
(1667, '5 Ngôn Ngữ Tình Yêu', '5-ngon-ngu-tinh-yeu', 'Gary Chapman', 'Giới thiệu năm cách thể hiện và đón nhận tình yêu trong các mối quan hệ.', 99000, 79000, 70, '/uploads/covers/tam-ly-5-ngon-ngu-tinh-yeu.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.018', '2026-11-25 15:56:53.417', 0),
(1668, 'Gắn Bó Yêu Thương', 'gan-bo-yeu-thuong', 'Amir Levine & Rachel S. F. Heller', 'Giới thiệu các kiểu gắn bó và cách chúng có thể ảnh hưởng đến quan hệ tình cảm.', 129000, 105000, 55, '/uploads/covers/tam-ly-gan-bo-yeu-thuong.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.023', '2026-11-25 15:56:53.417', 0),
(1669, 'Đọc Vị Bất Kỳ Ai', 'doc-vi-bat-ky-ai-tam-ly', 'David J. Lieberman', 'Cuốn sách phổ biến về quan sát hành vi và tìm hiểu suy nghĩ của người đối diện.', 89000, 72000, 65, '/uploads/covers/tam-ly-doc-vi-bat-ky-ai.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.028', '2026-11-25 15:56:53.417', 0),
(1670, 'Điểm Bùng Phát', 'diem-bung-phat', 'Malcolm Gladwell', 'Phân tích cách một ý tưởng, sản phẩm hay xu hướng có thể lan rộng và tạo thành hiện tượng.', 119000, 95000, 50, '/uploads/covers/tam-ly-diem-bung-phat.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.034', '2026-11-25 15:56:53.417', 0),
(1671, 'Phi Lý Trí', 'phi-ly-tri', 'Dan Ariely', 'Khảo sát những cách con người thường đưa ra quyết định không hoàn toàn lý trí.', 129000, 105000, 55, '/uploads/covers/tam-ly-phi-ly-tri.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.039', '2026-11-25 15:56:53.417', 0),
(1672, 'Hiệu Ứng Chim Mồi', 'hieu-ung-chim-moi', 'Hảo Nhiên & Quốc Khánh', 'Giới thiệu hiệu ứng chim mồi và một số ứng dụng của nó trong hành vi lựa chọn.', 95000, 75000, 65, '/uploads/covers/tam-ly-hieu-ung-chim-moi.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.044', '2026-11-25 15:56:53.417', 0),
(1673, 'Thao Túng Tâm Lý', 'thao-tung-tam-ly', 'Shannon Thomas', 'Nhận diện các hành vi thao túng và tìm cách xây dựng ranh giới an toàn trong quan hệ.', 125000, 99000, 45, '/uploads/covers/tam-ly-thao-tung-tam-ly.jpg', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.050', '2026-11-25 15:56:53.417', 0),
(1674, 'Tâm Lý Học Tội Phạm', 'tam-ly-hoc-toi-pham', 'Diệp Hồng Vũ', 'Khái quát một số chủ đề về hành vi phạm tội và tâm lý học pháp y.', 145000, 119000, 40, '/uploads/covers/tam-ly-tam-ly-hoc-toi-pham.webp', NULL, NULL, NULL, 7, '2026-11-25 15:25:51.054', '2026-11-25 15:56:53.417', 0),
(1675, 'Tiềm Năng Tiềm Ẩn', 'tiem-nang-tiem-an', 'Adam Grant', 'Adam Grant khám phá cách phát hiện và phát triển năng lực còn tiềm ẩn của mỗi người.', 149000, 125000, 45, '/uploads/covers/khoa-hoc-tiem-nang-tiem-an.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.805', '2026-11-25 15:36:53.805', 0),
(1676, 'Giai Điệu Dây Và Bản Giao Hưởng Của Vũ Trụ', 'giai-dieu-day-va-ban-giao-huong-cua-vu-tru', 'Brian Greene', 'Lời giới thiệu phổ thông về lý thuyết dây và những câu hỏi nền tảng của vật lý hiện đại.', 189000, 159000, 35, '/uploads/covers/khoa-hoc-giai-dieu-day-va-ban-giao-huong-cua-vu-tru.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.814', '2026-11-25 15:36:53.814', 0),
(1677, 'Vũ Trụ', 'vu-tru-carl-sagan', 'Carl Sagan', 'Carl Sagan kể về sự hình thành và tiến hóa của vũ trụ, sự sống và nền văn minh.', 179000, 149000, 40, '/uploads/covers/khoa-hoc-vu-tru-carl-sagan.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.819', '2026-11-25 15:36:53.819', 0),
(1678, 'Life 3.0: Con Người Trong Kỷ Nguyên Trí Tuệ Nhân Tạo', 'life-3-0-max-tegmark', 'Max Tegmark', 'Bàn về tương lai của trí tuệ nhân tạo và những lựa chọn của con người trong kỷ nguyên mới.', 169000, 139000, 45, '/uploads/covers/khoa-hoc-life-3-0.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.824', '2026-11-25 15:36:53.824', 0),
(1679, 'Nguồn Gốc Các Loài', 'nguon-goc-cac-loai', 'Charles Darwin', 'Tác phẩm kinh điển trình bày học thuyết tiến hóa và chọn lọc tự nhiên của Darwin.', 129000, 105000, 50, '/uploads/covers/khoa-hoc-nguon-goc-cac-loai.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.829', '2026-11-25 15:36:53.829', 0),
(1680, 'Định Lý Cuối Cùng Của Fermat', 'dinh-ly-cuoi-cung-cua-fermat', 'Simon Singh', 'Câu chuyện về định lý nổi tiếng của Fermat và hành trình nhiều thế kỷ để tìm lời giải.', 139000, 115000, 40, '/uploads/covers/khoa-hoc-dinh-ly-cuoi-cung-cua-fermat.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.836', '2026-11-25 15:36:53.836', 0),
(1681, 'Gen: Lịch Sử Và Tương Lai Của Nhân Loại', 'gen-lich-su-va-tuong-lai-cua-nhan-loai', 'Siddhartha Mukherjee', 'Hành trình tìm hiểu về gen, di truyền học và những câu hỏi đạo đức của công nghệ sinh học.', 199000, 169000, 35, '/uploads/covers/khoa-hoc-gen-lich-su-va-tuong-lai-cua-nhan-loai.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.842', '2026-11-25 15:36:53.842', 0),
(1682, 'Vật Lý Của Những Điều Tưởng Chừng Bất Khả', 'vat-ly-cua-nhung-dieu-tuong-chung-bat-kha', 'Michio Kaku', 'Khảo sát những ý tưởng khoa học từng được xem là bất khả thi và giới hạn của công nghệ.', 149000, 119000, 45, '/uploads/covers/khoa-hoc-vat-ly-cua-nhung-dieu-tuong-chung-bat-kha.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.846', '2026-11-25 15:36:53.846', 0),
(1683, 'Cơ Thể: Chuyến Du Hành Đến Mọi Bộ Phận Của Chúng Ta', 'co-the-bill-bryson', 'Bill Bryson', 'Chuyến khám phá dễ hiểu về các cơ quan và hệ thống hoạt động trong cơ thể người.', 159000, 132000, 40, '/uploads/covers/khoa-hoc-co-the-bill-bryson.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.852', '2026-11-25 15:36:53.852', 0),
(1684, '7 Bài Học Hay Nhất Về Vật Lý', 'bay-bai-hoc-hay-nhat-ve-vat-ly', 'Carlo Rovelli', 'Bảy bài viết ngắn giới thiệu những ý tưởng quan trọng của vật lý hiện đại.', 89000, 72000, 60, '/uploads/covers/khoa-hoc-bay-bai-hoc-hay-nhat-ve-vat-ly.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.857', '2026-11-25 15:36:53.857', 0),
(1685, 'Vật Lý Thiên Văn Cho Người Vội Vã', 'vat-ly-thien-van-cho-nguoi-voi-va', 'Neil deGrasse Tyson', 'Những khái niệm cơ bản về vũ trụ được trình bày ngắn gọn, dễ tiếp cận.', 99000, 79000, 55, '/uploads/covers/khoa-hoc-vat-ly-thien-van-cho-nguoi-voi-va.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.865', '2026-11-25 15:36:53.865', 0),
(1686, 'Sapiens: Lược Sử Loài Người', 'sapiens-luoc-su-loai-nguoi', 'Yuval Noah Harari', 'Tác giả nhìn lại lịch sử loài người từ thời tiền sử đến xã hội hiện đại.', 189000, 159000, 50, '/uploads/covers/khoa-hoc-sapiens-luoc-su-loai-nguoi.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.874', '2026-11-25 15:36:53.874', 0),
(1687, 'Gen Vị Kỷ', 'gen-vi-ky', 'Richard Dawkins', 'Một cách tiếp cận có ảnh hưởng về tiến hóa và vai trò của gen trong sinh học.', 169000, 139000, 40, '/uploads/covers/khoa-hoc-gen-vi-ky.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.882', '2026-11-25 15:36:53.882', 0),
(1688, 'Lược Sử Thời Gian', 'luoc-su-thoi-gian', 'Stephen Hawking', 'Cuốn sách phổ thông giới thiệu các câu hỏi lớn về không gian, thời gian và vũ trụ.', 119000, 95000, 50, '/uploads/covers/khoa-hoc-luoc-su-thoi-gian.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.891', '2026-11-25 15:36:53.891', 0),
(1689, 'Thế Giới Bị Quỷ Ám', 'the-gioi-bi-quy-am', 'Carl Sagan', 'Carl Sagan bàn về tư duy phản biện và vai trò của phương pháp khoa học trong đời sống.', 159000, 132000, 35, '/uploads/covers/khoa-hoc-the-gioi-bi-quy-am.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.898', '2026-11-25 15:36:53.898', 0),
(1690, 'Hoàng Đế Của Bách Bệnh: Lịch Sử Ung Thư', 'hoang-de-cua-bach-benh', 'Siddhartha Mukherjee', 'Lịch sử nghiên cứu ung thư được kể qua khoa học, y học và những con người liên quan.', 199000, 169000, 30, '/uploads/covers/khoa-hoc-hoang-de-cua-bach-benh.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.904', '2026-11-25 15:36:53.904', 0),
(1691, 'Súng, Vi Trùng Và Thép', 'sung-vi-trung-va-thep', 'Jared Diamond', 'Tác giả khảo sát các yếu tố địa lý, môi trường và lịch sử góp phần định hình xã hội loài người.', 189000, 159000, 40, '/uploads/covers/khoa-hoc-sung-vi-trung-va-thep.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.917', '2026-11-25 15:36:53.917', 0),
(1692, 'Những Nhà Khám Phá', 'nhung-nha-kham-pha', 'Daniel J. Boorstin', 'Lược sử hành trình khám phá thế giới và khát vọng tìm hiểu tự nhiên của con người.', 179000, 149000, 35, '/uploads/covers/khoa-hoc-nhung-nha-kham-pha.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.927', '2026-11-25 15:36:53.927', 0),
(1693, 'Homo Deus: Lược Sử Tương Lai', 'homo-deus-luoc-su-tuong-lai', 'Yuval Noah Harari', 'Suy ngẫm về những mục tiêu và thách thức mà nhân loại có thể đối mặt trong tương lai.', 179000, 149000, 45, '/uploads/covers/khoa-hoc-homo-deus-luoc-su-tuong-lai.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.934', '2026-11-25 15:36:53.934', 0),
(1694, 'Thế Giới Như Tôi Thấy', 'the-gioi-nhu-toi-thay', 'Albert Einstein', 'Tập hợp những suy ngẫm của Einstein về khoa học, xã hội và thế giới quanh ông.', 109000, 89000, 50, '/uploads/covers/khoa-hoc-the-gioi-nhu-toi-thay.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.941', '2026-11-25 15:36:53.941', 0),
(1695, 'Mật Mã: Từ Cổ Điển Đến Lượng Tử', 'mat-ma-tu-co-dien-den-luong-tu', 'Simon Singh', 'Lịch sử mật mã và những cuộc đấu trí xung quanh việc bảo vệ, giải mã thông tin.', 149000, 125000, 40, '/uploads/covers/khoa-hoc-mat-ma-tu-co-dien-den-luong-tu.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.947', '2026-11-25 15:36:53.947', 0),
(1696, 'Súng, Vi Trùng Và Thép (Bìa Khác)', 'sung-vi-trung-va-thep-bia-khac', 'Jared Diamond', 'Một ấn bản bìa khác của tác phẩm về các yếu tố định hình lịch sử và xã hội loài người.', 179000, 149000, 35, '/uploads/covers/khoa-hoc-sung-vi-trung-va-thep-bia-khac.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.952', '2026-11-25 15:36:53.952', 0),
(1697, 'Vũ Trụ Trong Vỏ Hạt Dẻ', 'vu-tru-trong-vo-hat-de', 'Stephen Hawking', 'Giới thiệu những ý tưởng về vũ trụ, không-thời gian và vật lý hiện đại qua hình ảnh trực quan.', 139000, 115000, 45, '/uploads/covers/khoa-hoc-vu-tru-trong-vo-hat-de.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.956', '2026-11-25 15:36:53.956', 0),
(1698, 'Siêu Trí Tuệ', 'sieu-tri-tue', 'Nick Bostrom', 'Nick Bostrom phân tích các câu hỏi và thách thức quanh khả năng xuất hiện trí tuệ nhân tạo vượt trội.', 169000, 139000, 35, '/uploads/covers/khoa-hoc-sieu-tri-tue.jpg', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.960', '2026-11-25 15:36:53.960', 0),
(1699, 'Lược Sử Hố Đen', 'luoc-su-ho-den', 'Dr. Becky Smethurst', 'Khám phá những điều cơ bản về hố đen và các quan sát khoa học liên quan.', 109000, 89000, 45, '/uploads/covers/khoa-hoc-luoc-su-ho-den.webp', NULL, NULL, NULL, 5, '2026-11-25 15:36:53.964', '2026-11-25 15:36:53.964', 0),
(1700, 'Thánh Gióng', 'thanh-giong', 'Nguyễn Giang (Sưu tầm và biên soạn)', 'Truyện dân gian Việt Nam về người anh hùng Thánh Gióng.', 69000, 59000, 55, '/uploads/covers/lich-su-thanh-giong.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1701, 'Lịch Sử Cà Phê', 'lich-su-ca-phe', 'Antony Wild', 'Khám phá lịch sử cà phê và những hành trình của thức uống này qua các nền văn hóa.', 159000, 129000, 40, '/uploads/covers/lich-su-ca-phe.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1702, 'Lịch Sử Một Tội Ác', 'lich-su-mot-toi-ac', 'E. Van-Truong', 'Tiểu thuyết lịch sử về một tội ác và những biến động của thời đại.', 119000, 99000, 35, '/uploads/covers/lich-su-mot-toi-ac.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1703, 'Lịch Sử Của Sách', 'lich-su-cua-sach', 'James Raven', 'Khám phá lịch sử của sách và vai trò của sách trong đời sống nhân loại.', 189000, 159000, 35, '/uploads/covers/lich-su-cua-sach.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1704, 'Thế Giới Phẳng', 'the-gioi-phang', 'Thomas L. Friedman', 'Phân tích những thay đổi của toàn cầu hóa và thế giới hiện đại.', 199000, 169000, 45, '/uploads/covers/lich-su-the-gioi-phang.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1705, 'Lịch Sử Việt Nam Thời Tự Chủ', 'lich-su-viet-nam-thoi-tu-chu', 'Hồ Bạch Thảo', 'Khảo cứu lịch sử Việt Nam trong các thời kỳ tự chủ.', 249000, 219000, 30, '/uploads/covers/lich-su-viet-nam-thoi-tu-chu.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1706, 'Trần Quốc Toản', 'tran-quoc-toan', 'Lưu Sơn Minh', 'Câu chuyện về người anh hùng trẻ tuổi Trần Quốc Toản trong lịch sử Việt Nam.', 75000, 65000, 50, '/uploads/covers/lich-su-tran-quoc-toan.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1707, 'Thăng Long - Hà Nội: Một Nghìn Sự Kiện Lịch Sử', 'thang-long-ha-noi-mot-nghin-su-kien-lich-su', 'Vũ Văn Quân (Chủ biên)', 'Tập hợp các sự kiện tiêu biểu trong lịch sử Thăng Long - Hà Nội.', 189000, 159000, 35, '/uploads/covers/lich-su-thang-long-ha-noi.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1708, 'Lược Sử Thế Giới', 'luoc-su-the-gioi', 'E. H. Gombrich', 'Khái lược lịch sử thế giới qua các thời kỳ và nền văn minh.', 149000, 125000, 45, '/uploads/covers/lich-su-luoc-su-the-gioi.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1709, 'Lịch Sử Khai Phá Vùng Đất Nam Bộ', 'lich-su-khai-pha-vung-dat-nam-bo', 'Huỳnh Lứa, Lê Quang Minh, Lê Văn Nam, Đỗ Hữu Nghiêm', 'Nghiên cứu quá trình khai phá và phát triển vùng đất Nam Bộ.', 219000, 189000, 30, '/uploads/covers/lich-su-khai-pha-nam-bo.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1710, 'The History of Vietnam', 'the-history-of-vietnam', 'Bernard M. Ashcroft', 'Khái quát lịch sử Việt Nam từ các nền văn minh cổ đến thời cận đại.', 299000, 259000, 25, '/uploads/covers/lich-su-the-history-of-vietnam.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1711, 'Đại Việt Sử Ký Tục Biên', 'dai-viet-su-ky-tuc-bien', 'Viện Hàn lâm Khoa học xã hội Việt Nam', 'Ghi chép lịch sử Đại Việt giai đoạn 1676-1789.', 250000, 220000, 25, '/uploads/covers/lich-su-dai-viet-su-ky-tuc-bien.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1712, 'Văn Minh: Phương Tây Và Phần Còn Lại Của Thế Giới', 'van-minh-phuong-tay-va-phan-con-lai-cua-the-gioi', 'Niall Ferguson', 'Khảo sát sự hình thành của nền văn minh phương Tây và ảnh hưởng của nó trên thế giới.', 219000, 189000, 35, '/uploads/covers/lich-su-van-minh-phuong-tay.webp', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1713, 'A Little History of the World', 'a-little-history-of-the-world', 'E. H. Gombrich', 'An accessible introduction to major events and civilizations in world history.', 189000, 159000, 30, '/uploads/covers/lich-su-a-little-history-of-the-world.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1714, 'Súng, Vi Trùng Và Thép', 'sung-vi-trung-va-thep-lich-su', 'Jared Diamond', 'Phân tích các yếu tố địa lý, môi trường và xã hội góp phần định hình lịch sử nhân loại.', 199000, 169000, 40, '/uploads/covers/lich-su-sung-vi-trung-va-thep.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1715, 'Lịch Sử Giáo Dục Việt Nam', 'lich-su-giao-duc-viet-nam', 'Bùi Minh Hiền, Nguyễn Quốc Trị', 'Khảo cứu quá trình hình thành và phát triển của giáo dục Việt Nam.', 179000, 149000, 35, '/uploads/covers/lich-su-giao-duc-viet-nam.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1716, 'Sapiens: Lược Sử Loài Người', 'sapiens-luoc-su-loai-nguoi-lich-su', 'Yuval Noah Harari', 'Lược nhìn lịch sử loài người từ thời tiền sử đến xã hội hiện đại.', 199000, 169000, 45, '/uploads/covers/lich-su-sapiens-luoc-su-loai-nguoi.webp', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1717, 'Nhật Ký Trong Tù', 'nhat-ky-trong-tu', 'Hồ Chí Minh', 'Tập thơ ghi lại những trải nghiệm của Hồ Chí Minh trong thời gian bị giam giữ.', 59000, 49000, 60, '/uploads/covers/lich-su-nhat-ky-trong-tu.jpg', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1718, 'Sự Suy Tàn Và Sụp Đổ Của Đế Chế La Mã', 'su-suy-tan-va-sup-do-cua-de-che-la-ma', 'Edward Gibbon', 'Khảo cứu quá trình suy tàn và sụp đổ của Đế chế La Mã.', 349000, 299000, 25, '/uploads/covers/lich-su-suy-tan-de-che-la-ma.webp', NULL, NULL, NULL, 6, '2026-11-25 16:01:53.390', '2026-11-25 16:01:53.390', 0),
(1719, 'Đại Dịch Tâm Lý Thời Hiện Đại', 'dai-dich-tam-ly-thoi-hien-dai', 'Nghĩ Quế', 'Sách bàn về những áp lực tâm lý trong đời sống hiện đại.', 109000, 89000, 45, '/uploads/covers/thieu-nhi-dai-dich-tam-ly-thoi-hien-dai.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1720, 'Những Ô Cửa Sáng Đèn', 'nhung-o-cua-sang-den', 'Kim Hải', 'Truyện dài về những câu chuyện đời thường của trẻ nhỏ.', 99000, 79000, 35, '/uploads/covers/thieu-nhi-nhung-o-cua-sang-den.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1721, 'Bản Thành Phố', 'ban-thanh-pho', 'Nguyễn Thị Thanh Bình', 'Câu chuyện thiếu nhi về thành phố và những người bạn nhỏ.', 89000, 69000, 40, '/uploads/covers/thieu-nhi-ban-thanh-pho.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1722, 'Thao Túng Tâm Lý', 'thao-tung-tam-ly-shannon-thomas', 'Shannon Thomas', 'Nhận diện và phục hồi sau những tổn thương tâm lý tiềm ẩn.', 149000, 125000, 30, '/uploads/covers/thieu-nhi-thao-tung-tam-ly-shannon-thomas.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1723, 'Khu Vườn Hạnh Phúc', 'khu-vuon-hanh-phuc', 'Nguyễn Thái Hải', 'Truyện đồng thoại nhẹ nhàng dành cho bạn đọc nhỏ tuổi.', 89000, 69000, 50, '/uploads/covers/thieu-nhi-khu-vuon-hanh-phuc.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1724, 'Sự Im Lặng Của Bầy Cừu', 'su-im-lang-cua-bay-cuu', 'Thomas Harris', 'Tiểu thuyết trinh thám nổi tiếng của Thomas Harris.', 159000, 129000, 25, '/uploads/covers/thieu-nhi-su-im-lang-cua-bay-cuu.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1725, 'Tâm Lý Học Tội Phạm 1', 'tam-ly-hoc-toi-pham-1', 'Stanton E. Samenow', 'Tìm hiểu các góc nhìn tâm lý học về hành vi phạm tội.', 179000, 149000, 30, '/uploads/covers/thieu-nhi-tam-ly-hoc-toi-pham-1.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1726, 'Bạn Mới Là Chủ Nhân Cuộc Đời Mình', 'ban-moi-la-chu-nhan-cuoc-doi-minh', 'Lý Ái Linh', 'Những chia sẻ về việc làm chủ lựa chọn và cuộc sống của chính mình.', 159000, 129000, 35, '/uploads/covers/thieu-nhi-ban-moi-la-chu-nhan-cuoc-doi-minh.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1727, 'Chiếc Lá Cuối Cùng', 'chiec-la-cuoi-cung', 'O. Henry', 'Truyện ngắn kinh điển về tình bạn, niềm tin và lòng nhân ái.', 49000, 39000, 60, '/uploads/covers/thieu-nhi-chiec-la-cuoi-cung.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1728, 'Bà Ngoại Tôi Gửi Lời Xin Lỗi', 'ba-ngoai-toi-gui-loi-xin-loi', 'Fredrik Backman', 'Tiểu thuyết cảm động về tình thân, tuổi thơ và những lời xin lỗi.', 189000, 159000, 30, '/uploads/covers/thieu-nhi-ba-ngoai-toi-gui-loi-xin-loi.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0);
INSERT INTO `books` (`id`, `title`, `slug`, `author`, `description`, `price`, `discountPrice`, `stock`, `coverImage`, `pages`, `publisher`, `publicationYear`, `categoryId`, `createdAt`, `updatedAt`, `stockVersion`) VALUES
(1729, 'Điểm Đến Của Cuộc Đời', 'diem-den-cua-cuoc-doi', 'Đặng Hoàng Giang', 'Những câu chuyện và suy ngẫm về cuộc sống, lựa chọn và con người.', 169000, 139000, 35, '/uploads/covers/thieu-nhi-diem-den-cua-cuoc-doi.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1730, 'Sóng Gió Đầu Hàng Khơi', 'song-gio-dau-hang-khoi', 'Diệp Hồng Phương', 'Tập truyện ngắn dành cho bạn đọc nhỏ tuổi.', 79000, 65000, 45, '/uploads/covers/thieu-nhi-song-gio-dau-hang-khoi.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1731, 'Cho Tôi Xin Một Vé Đi Tuổi Thơ', 'cho-toi-xin-mot-ve-di-tuoi-tho', 'Nguyễn Nhật Ánh', 'Câu chuyện tuổi thơ trong sáng qua góc nhìn của những đứa trẻ.', 79000, 65000, 50, '/uploads/covers/thieu-nhi-cho-toi-xin-mot-ve-di-tuoi-tho.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1732, 'Trẻ Độn Mặt Vàng', 'tre-don-mat-vang', 'Văn Thành Lê', 'Tác phẩm thiếu nhi của nhà văn Văn Thành Lê.', 109000, 89000, 35, '/uploads/covers/thieu-nhi-tre-don-mat-vang.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1733, 'Những Giấc Mơ Xanh', 'nhung-giac-mo-xanh', 'Nguyễn Công Kiệt', 'Tập truyện ngắn dành cho thiếu nhi.', 89000, 69000, 50, '/uploads/covers/thieu-nhi-nhung-giac-mo-xanh.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1734, 'Hồ Sơ Tâm Lý Học Kẻ Điên', 'ho-so-tam-ly-hoc-ke-dien', 'Mục Qua', 'Tác phẩm tâm lý học về hành vi và những góc khuất trong tâm trí.', 179000, 149000, 30, '/uploads/covers/thieu-nhi-ho-so-tam-ly-hoc-ke-dien.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1735, 'Con Chim Xanh Biếc Bay Về', 'con-chim-xanh-biec-bay-ve', 'Nguyễn Nhật Ánh', 'Tiểu thuyết về tình bạn, tình yêu và những năm tháng tuổi trẻ.', 119000, 99000, 40, '/uploads/covers/thieu-nhi-con-chim-xanh-biec-bay-ve.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1736, 'Lý Thuyết Trò Chơi', 'ly-thuyet-tro-choi', 'Trần Phách Hàm', 'Giới thiệu cách phân tích lựa chọn và chiến lược trong các tình huống tương tác.', 169000, 139000, 30, '/uploads/covers/thieu-nhi-ly-thuyet-tro-choi.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1737, 'Người Bà Tài Giỏi Vùng Saga', 'nguoi-ba-tai-gioi-vung-saga', 'Yoshichi Shimada', 'Câu chuyện ấm áp về tuổi thơ và người bà ở vùng Saga.', 149000, 125000, 35, '/uploads/covers/thieu-nhi-nguoi-ba-tai-gioi-vung-saga.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1738, 'Thị Trấn Mèo', 'thi-tran-meo', 'Nekomaki', 'Truyện tranh nhẹ nhàng về cuộc sống thường ngày trong thị trấn mèo.', 129000, 105000, 40, '/uploads/covers/thieu-nhi-thi-tran-meo.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1739, 'Túp Lều Bác Tôm', 'tup-leu-bac-tom', 'Harriet Beecher Stowe', 'Tiểu thuyết kinh điển về số phận con người và lòng nhân ái.', 79000, 65000, 50, '/uploads/covers/thieu-nhi-tup-leu-bac-tom.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1740, 'Khói Bếp Không Tàn', 'khoi-bep-khong-tan', 'Lê Giang', 'Tản văn và bút ký về ký ức gia đình, quê nhà và nếp sống Việt.', 89000, 69000, 35, '/uploads/covers/thieu-nhi-khoi-bep-khong-tan.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1741, 'Cô Gái Đến Từ Hôm Qua', 'co-gai-den-tu-hom-qua', 'Nguyễn Nhật Ánh', 'Câu chuyện về tình bạn và những rung động đầu đời.', 79000, 65000, 50, '/uploads/covers/thieu-nhi-co-gai-den-tu-hom-qua.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1742, 'Chú Bé Mang Pyjama Sọc', 'chu-be-mang-pyjama-soc', 'John Boyne', 'Tiểu thuyết về tình bạn giữa hai cậu bé trong bối cảnh chiến tranh.', 149000, 125000, 30, '/uploads/covers/thieu-nhi-chu-be-mang-pyjama-soc.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1743, 'Cho Tôi Xin Một Vé Đi Tuổi Thơ', 'cho-toi-xin-mot-ve-di-tuoi-tho-bia-khac', 'Nguyễn Nhật Ánh', 'Một ấn bản bìa khác của câu chuyện tuổi thơ của Nguyễn Nhật Ánh.', 79000, 65000, 40, '/uploads/covers/thieu-nhi-cho-toi-xin-mot-ve-di-tuoi-tho-bia-khac.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1744, 'Đúng Người, Không Sai Thời Điểm', 'dung-nguoi-khong-sai-thoi-diem', 'Thân Trang', 'Tản văn về các mối quan hệ và những thời điểm trong cuộc sống.', 119000, 99000, 35, '/uploads/covers/thieu-nhi-dung-nguoi-khong-sai-thoi-diem.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1745, 'Cho Tôi Xin Một Vé Đi Tuổi Thơ', 'cho-toi-xin-mot-ve-di-tuoi-tho-bia-dac-biet', 'Nguyễn Nhật Ánh', 'Phiên bản màu đặc biệt của câu chuyện tuổi thơ của Nguyễn Nhật Ánh.', 89000, 74000, 40, '/uploads/covers/thieu-nhi-cho-toi-xin-mot-ve-di-tuoi-tho-bia-dac-biet.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1746, 'Totto-chan: Cô Bé Bên Cửa Sổ', 'totto-chan-co-be-ben-cua-so', 'Tetsuko Kuroyanagi', 'Hồi ức tuổi thơ về cô bé Totto-chan và ngôi trường đặc biệt.', 179000, 149000, 30, '/uploads/covers/thieu-nhi-totto-chan-co-be-ben-cua-so.jpg', NULL, NULL, NULL, 4, '2026-11-25 16:05:30.867', '2026-11-25 16:05:30.867', 0),
(1747, 'Từ Đói Nghèo Đến Thịnh Vượng', 'tu-doi-ngheo-den-thinh-vuong', 'Arnold Kling và Nick Schultz', 'Tìm hiểu các yếu tố và chính sách góp phần thúc đẩy thịnh vượng.', 179000, 149000, 35, '/uploads/covers/kinh-te-tu-doi-ngheo-den-thinh-vuong.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1748, 'Những Người Làm Chủ Số 1 Việt Nam', 'nhung-nguoi-lam-chu-so-1-viet-nam', 'Đàm Linh', 'Chân dung những doanh nhân và nhà lãnh đạo doanh nghiệp tiêu biểu tại Việt Nam.', 149000, 125000, 35, '/uploads/covers/kinh-te-nhung-nguoi-lam-chu-so-1-viet-nam.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1749, 'Khách Hàng Chưa Phải Là Thượng Đế', 'khach-hang-chua-phai-la-thuong-de', 'Hal F. Rosenbluth và Diane McFerrin Peters', 'Cách xây dựng môi trường làm việc giúp nhân viên phục vụ khách hàng tốt hơn.', 169000, 139000, 30, '/uploads/covers/kinh-te-khach-hang-chua-phai-la-thuong-de.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1750, 'Chiến Tranh Tiền Tệ', 'chien-tranh-tien-te', 'Song Hong Bing', 'Tác giả bàn về lịch sử tiền tệ và những biến động trong hệ thống tài chính.', 189000, 159000, 35, '/uploads/covers/kinh-te-chien-tranh-tien-te.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1751, 'Tư Duy Đa Chiều', 'tu-duy-da-chieu', 'Edward de Bono', 'Phương pháp tiếp cận vấn đề theo hướng sáng tạo và khác biệt.', 159000, 129000, 40, '/uploads/covers/kinh-te-tu-duy-da-chieu.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1752, 'Bí Quyết Đầu Tư Và Kinh Doanh Chứng Khoán Của Tỷ Phú Warren Buffett Và George Soros', 'bi-quyet-dau-tu-kinh-doanh-chung-khoan-warren-buffett-george-soros', 'Mark Tier', 'Tìm hiểu các nguyên tắc đầu tư của Warren Buffett và George Soros.', 199000, 169000, 30, '/uploads/covers/kinh-te-bi-quyet-dau-tu-chung-khoan.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1753, 'Tập Trung Sức Mạnh Của Tư Duy Có Mục Tiêu', 'tap-trung-suc-manh-tu-duy-co-muc-tieu', 'Jurgen Wolff', 'Các phương pháp tập trung tư duy để hướng tới mục tiêu cụ thể.', 149000, 119000, 35, '/uploads/covers/kinh-te-tap-trung-suc-manh-tu-duy-co-muc-tieu.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1754, 'Mỗi Ngày Một Bài Học', 'moi-ngay-mot-bai-hoc', 'Matsushita Konosuke', '365 bài học về kinh doanh và cuộc sống từ người Nhật.', 159000, 129000, 40, '/uploads/covers/kinh-te-moi-ngay-mot-bai-hoc.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1755, 'Cơ Hội Chỉ Đến Với Người Có Chuẩn Bị', 'co-hoi-chi-den-voi-nguoi-co-chuan-bi', 'Dữ Tư', 'Những gợi ý giúp chuẩn bị và nắm bắt cơ hội trong công việc, cuộc sống.', 139000, 109000, 35, '/uploads/covers/kinh-te-co-hoi-chi-den-voi-nguoi-co-chuan-bi.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1756, 'Tâm Lý Thị Trường Chứng Khoán', 'tam-ly-thi-truong-chung-khoan', 'George Charles Selden', 'Phân tích tâm lý đám đông và hành vi nhà đầu tư trên thị trường chứng khoán.', 179000, 149000, 30, '/uploads/covers/kinh-te-tam-ly-thi-truong-chung-khoan.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1757, 'Bán Hàng Cho Những Gã Khổng Lồ', 'ban-hang-cho-nhung-ga-khong-lo', 'Jill Konrath', 'Chiến lược tiếp cận và bán hàng cho các doanh nghiệp lớn.', 159000, 129000, 30, '/uploads/covers/kinh-te-ban-hang-cho-nhung-ga-khong-lo.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1758, 'Chào Hàng Chuyên Nghiệp Để Bán Hàng Thành Công', 'chao-hang-chuyen-nghiep-de-ban-hang-thanh-cong', 'Lưu Chí Văn và Thu Trần', 'Hướng dẫn xây dựng quy trình chào hàng chuyên nghiệp và hiệu quả.', 149000, 119000, 35, '/uploads/covers/kinh-te-chao-hang-chuyen-nghiep.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1759, 'Cẩm Nang Sự Nghiệp Hậu Tốt Nghiệp', 'cam-nang-su-nghiep-hau-tot-nghiep', 'Steve Rook', 'Gợi ý chuẩn bị cho công việc và sự nghiệp sau khi tốt nghiệp.', 129000, 99000, 35, '/uploads/covers/kinh-te-cam-nang-su-nghiep-hau-tot-nghiep.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1760, 'Phương Pháp Đầu Tư Warren Buffett', 'phuong-phap-dau-tu-warren-buffett', 'Robert G. Hagstrom', 'Trình bày các nguyên lý đầu tư của Warren Buffett.', 189000, 159000, 30, '/uploads/covers/kinh-te-phuong-phap-dau-tu-warren-buffett.jpg', NULL, NULL, NULL, 3, '2026-11-25 16:08:41.788', '2026-11-25 16:08:41.788', 0),
(1761, 'Các Chuyên Đề Bồi Dưỡng Học Sinh Giỏi Tiếng Anh 9', 'boi-duong-hoc-sinh-gioi-tieng-anh-9-truc-linh', 'Trúc Linh', 'Tổng hợp chuyên đề và bài tập tiếng Anh dành cho học sinh lớp 9 ôn luyện học sinh giỏi.', 98000, 79000, 35, '/uploads/covers/ngoai-ngu-boi-duong-hoc-sinh-gioi-tieng-anh-9.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1762, 'Vocabulary for IELTS', 'vocabulary-for-ielts-anneli-williams', 'Anneli Williams', 'Tài liệu học và mở rộng vốn từ vựng phục vụ kỳ thi IELTS.', 145000, 119000, 30, '/uploads/covers/ngoai-ngu-vocabulary-for-ielts.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1763, 'Tự Học Tiếng Anh Cấp Tốc Cho Người Mới Bắt Đầu', 'tu-hoc-tieng-anh-cap-toc-cho-nguoi-moi-bat-dau', 'The Windy', 'Giáo trình tự học tiếng Anh với nội dung căn bản dành cho người mới bắt đầu.', 89000, 69000, 40, '/uploads/covers/ngoai-ngu-tu-hoc-tieng-anh-cap-toc-cho-nguoi-moi-bat-dau.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1764, 'C2 Proficiency English Vocabulary (2020 Revised Edition)', 'c2-proficiency-english-vocabulary-2020-revised-edition', 'Nhiều tác giả', 'Tài liệu từ vựng hỗ trợ người học chuẩn bị cho kỳ thi C2 Proficiency.', 159000, 129000, 25, '/uploads/covers/ngoai-ngu-c2-proficiency-english-vocabulary.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1765, '5000 Từ Vựng Tiếng Anh Thông Dụng Nhất', '5000-tu-vung-tieng-anh-thong-dung-nhat', 'The Windy', 'Tập hợp các từ vựng tiếng Anh thông dụng giúp người học mở rộng vốn từ.', 99000, 79000, 40, '/uploads/covers/ngoai-ngu-5000-tu-vung-tieng-anh-thong-dung-nhat.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1766, 'Smart IELTS Writing', 'smart-ielts-writing', 'James Brown, Hanna Hu', 'Hướng dẫn luyện kỹ năng viết và phát triển ý tưởng cho bài thi IELTS.', 169000, 139000, 30, '/uploads/covers/ngoai-ngu-smart-ielts-writing.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1767, '360 Động Từ Bất Quy Tắc', '360-dong-tu-bat-quy-tac', 'Nhiều tác giả', 'Bảng tra cứu các động từ bất quy tắc tiếng Anh thường dùng.', 59000, 45000, 50, '/uploads/covers/ngoai-ngu-360-dong-tu-bat-quy-tac.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1768, 'Bài Tập Ngữ Pháp Tiếng Anh Căn Bản', 'bai-tap-ngu-phap-tieng-anh-can-ban', 'The Windy', 'Bài tập thực hành các điểm ngữ pháp tiếng Anh căn bản.', 89000, 69000, 35, '/uploads/covers/ngoai-ngu-bai-tap-ngu-phap-tieng-anh-can-ban.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1769, 'English File Beginner Student\'s Book with Online Practice (Fourth Edition)', 'english-file-beginner-students-book-fourth-edition', 'Christina Latham-Koenig, Clive Oxenden, Jerry Lambert', 'Giáo trình tiếng Anh trình độ Beginner kèm bài luyện tập trực tuyến.', 249000, 209000, 20, '/uploads/covers/ngoai-ngu-english-file-beginner-students-book-fourth-edition.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1770, 'Perfect IELTS Vocabulary', 'perfect-ielts-vocabulary', 'William Jang', 'Tài liệu củng cố từ vựng và cách sử dụng từ trong bài thi IELTS.', 149000, 119000, 30, '/uploads/covers/ngoai-ngu-perfect-ielts-vocabulary.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1771, 'IELTS Writing Masterclass 8.5', 'ielts-writing-masterclass-85', 'Marc Roche', 'Hướng dẫn nâng cao kỹ năng viết IELTS với các chiến lược và bài mẫu.', 179000, 149000, 25, '/uploads/covers/ngoai-ngu-ielts-writing-masterclass-85.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1772, 'Bồi Dưỡng Học Sinh Giỏi Tiếng Anh 11', 'boi-duong-hoc-sinh-gioi-tieng-anh-11-nguyen-phu-tho', 'Nguyễn Phú Thọ', 'Bài học và bài tập nâng cao dành cho học sinh lớp 11 ôn luyện học sinh giỏi.', 98000, 79000, 35, '/uploads/covers/ngoai-ngu-boi-duong-hoc-sinh-gioi-tieng-anh-11.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1773, 'Ngữ Pháp Tiếng Anh', 'ngu-phap-tieng-anh-mai-lan-huong-nguyen-thanh-loan', 'Mai Lan Hương, Nguyễn Thanh Loan', 'Sách tham khảo hệ thống kiến thức ngữ pháp tiếng Anh.', 109000, 89000, 40, '/uploads/covers/ngoai-ngu-ngu-phap-tieng-anh-mai-lan-huong-nguyen-thanh-loan.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1774, 'English File Upper-Intermediate Student\'s E-book (Fourth Edition)', 'english-file-upper-intermediate-fourth-edition', 'Christina Latham-Koenig, Clive Oxenden, Kate Chomacki', 'Giáo trình tiếng Anh trình độ Upper-Intermediate, ấn bản thứ tư.', 249000, 209000, 20, '/uploads/covers/ngoai-ngu-english-file-upper-intermediate-fourth-edition.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1775, 'English File Beginner Student\'s Book and Workbook with Online Practice (Fourth Edition)', 'english-file-beginner-students-book-workbook-fourth-edition', 'Christina Latham-Koenig, Clive Oxenden, Jerry Lambert', 'Bộ giáo trình và bài tập tiếng Anh trình độ Beginner kèm luyện tập trực tuyến.', 299000, 259000, 20, '/uploads/covers/ngoai-ngu-english-file-beginner-students-book-workbook-fourth-edition.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1776, 'IELTS Speaking 8.5 Master Plan', 'ielts-speaking-85-master-plan', 'Marc Roche', 'Chiến lược luyện nói IELTS và phát triển câu trả lời cho các chủ đề thường gặp.', 169000, 139000, 25, '/uploads/covers/ngoai-ngu-ielts-speaking-85-master-plan.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1777, 'Collins Speaking for IELTS', 'collins-speaking-for-ielts', 'Karen Kovacs', 'Giáo trình thực hành kỹ năng nói dành cho người học IELTS.', 149000, 119000, 30, '/uploads/covers/ngoai-ngu-collins-speaking-for-ielts.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1778, 'Giải Thích Ngữ Pháp Tiếng Anh Với Bài Tập & Đáp Án', 'giai-thich-ngu-phap-tieng-anh-bai-tap-dap-an', 'Mai Lan Hương, Hà Thanh Uyên', 'Giải thích các chủ điểm ngữ pháp tiếng Anh kèm bài tập và đáp án.', 129000, 105000, 35, '/uploads/covers/ngoai-ngu-giai-thich-ngu-phap-tieng-anh-bai-tap-dap-an.webp', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1779, 'American English File Starter Multi-Pack B (Third Edition)', 'american-english-file-starter-multi-pack-b', 'Christina Latham-Koenig, Clive Oxenden, Jerry Lambert', 'Bộ sách học và bài tập tiếng Anh Mỹ trình độ Starter kèm luyện tập trực tuyến.', 289000, 249000, 20, '/uploads/covers/ngoai-ngu-american-english-file-starter-multi-pack-b.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1780, 'Academic Vocabulary in Use', 'academic-vocabulary-in-use', 'Michael McCarthy, Felicity O\'Dell', 'Tài liệu học và thực hành từ vựng tiếng Anh học thuật.', 169000, 139000, 25, '/uploads/covers/ngoai-ngu-academic-vocabulary-in-use.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1781, 'New International Business English: Student\'s Book', 'new-international-business-english-students-book', 'Leo Jones, Richard Alexander', 'Giáo trình tiếng Anh phục vụ giao dịch thương mại và môi trường kinh doanh quốc tế.', 159000, 129000, 25, '/uploads/covers/ngoai-ngu-new-international-business-english-students-book.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1782, 'English File B1 Student\'s Book and Workbook with Online Practice (Fourth Edition)', 'english-file-b1-students-book-workbook-fourth-edition', 'Christina Latham-Koenig, Clive Oxenden, Jerry Lambert', 'Bộ giáo trình và bài tập tiếng Anh trình độ B1 kèm luyện tập trực tuyến.', 299000, 259000, 20, '/uploads/covers/ngoai-ngu-english-file-b1-students-book-workbook-fourth-edition.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1783, '990 Thành Ngữ TOEIC Căn Bản', '990-thanh-ngu-toeic-can-ban', 'Ma Điểm Ly, Hoàng Thanh', 'Tuyển chọn thành ngữ thường gặp giúp người học chuẩn bị cho bài thi TOEIC.', 89000, 69000, 35, '/uploads/covers/ngoai-ngu-990-thanh-ngu-toeic-can-ban.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1784, 'Tổng Ôn Ngữ Pháp Tiếng Anh', 'tong-on-ngu-phap-tieng-anh', 'Trang Anh', 'Hệ thống kiến thức ngữ pháp và bài tập ôn luyện tiếng Anh.', 109000, 89000, 35, '/uploads/covers/ngoai-ngu-tong-on-ngu-phap-tieng-anh.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1785, 'Ngữ Pháp Tiếng Anh Dành Cho Học Sinh Với Bài Tập & Đáp Án', 'ngu-phap-tieng-anh-danh-cho-hoc-sinh', 'Mai Lan Hương, Nguyễn Thị Thanh Tâm', 'Sách ngữ pháp tiếng Anh dành cho học sinh, có bài tập và đáp án.', 119000, 95000, 35, '/uploads/covers/ngoai-ngu-ngu-phap-tieng-anh-danh-cho-hoc-sinh.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1786, 'Enrich Your IELTS Vocabulary', 'enrich-your-ielts-vocabulary', 'Du Mẫn Hồng', 'Học từ vựng IELTS bằng phương pháp ghi nhớ gốc từ kết hợp liên tưởng.', 139000, 109000, 25, '/uploads/covers/ngoai-ngu-enrich-your-ielts-vocabulary.jpg', NULL, NULL, NULL, 9, '2026-11-25 16:14:47.185', '2026-11-25 16:14:47.185', 0),
(1787, 'Vận Dụng Khoa Nhân Tướng Học Trong Ứng Xử Và Quản Lý', 'van-dung-khoa-nhan-tuong-hoc-trong-ung-xu-va-quan-ly', 'Việt Chương (biên soạn)', 'Sách tham khảo về cách vận dụng nhân tướng học trong giao tiếp và quản lý.', 129000, 105000, 30, '/uploads/covers/van-hoc-van-dung-khoa-nhan-tuong-hoc-trong-ung-xu-va-quan-ly.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1788, 'Trường Ca Achilles', 'truong-ca-achilles', 'Madeline Miller', 'Tiểu thuyết kể lại câu chuyện Achilles và Patroclus trong thần thoại Hy Lạp.', 159000, 129000, 30, '/uploads/covers/van-hoc-truong-ca-achilles.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1789, 'Điều Kỳ Diệu Của Tiệm Tạp Hóa Namiya', 'dieu-ky-dieu-cua-tiem-tap-hoa-namiya', 'Keigo Higashino', 'Những lá thư gửi đến tiệm tạp hóa Namiya kết nối số phận của nhiều con người.', 149000, 119000, 35, '/uploads/covers/van-hoc-dieu-ky-dieu-cua-tiem-tap-hoa-namiya.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1790, 'Nguyễn Trãi Quốc Âm Thi Tập', 'nguyen-trai-quoc-am-thi-tap', 'Nguyễn Trãi', 'Tuyển tập thơ Nôm của Nguyễn Trãi, một di sản tiêu biểu của văn học Việt Nam.', 189000, 159000, 20, '/uploads/covers/van-hoc-nguyen-trai-quoc-am-thi-tap.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1791, 'Hoa Hướng Dương', 'hoa-huong-duong-doan-gioi', 'Đoàn Giỏi', 'Tác phẩm văn học của nhà văn Đoàn Giỏi.', 99000, 79000, 30, '/uploads/covers/van-hoc-hoa-huong-duong.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1792, 'Tự Hú Gọi Mùa', 'tu-hu-goi-mua', 'Trần Công Nghị', 'Tập thơ của Trần Công Nghị.', 109000, 89000, 30, '/uploads/covers/van-hoc-tu-hu-goi-mua.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1793, 'Con Nhà Nghèo', 'con-nha-ngheo-ho-bieu-chanh', 'Hồ Biểu Chánh', 'Tiểu thuyết phản ánh cuộc sống và số phận con người Nam Bộ.', 89000, 69000, 35, '/uploads/covers/van-hoc-con-nha-ngheo.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1794, 'Ngữ Văn 11 Tập Hai', 'ngu-van-11-tap-hai', 'Bộ Giáo dục và Đào tạo', 'Sách giáo khoa Ngữ văn lớp 11, tập hai.', 45000, 39000, 40, '/uploads/covers/van-hoc-ngu-van-11-tap-hai.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1795, 'Con Của Noé', 'con-cua-noe', 'Éric-Emmanuel Schmitt', 'Tiểu thuyết về lòng nhân ái và những phận người trong thời chiến.', 119000, 95000, 30, '/uploads/covers/van-hoc-con-cua-noe.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1796, 'Con Nhà Giàu', 'con-nha-giau-ho-bieu-chanh', 'Hồ Biểu Chánh', 'Tiểu thuyết xã hội của nhà văn Hồ Biểu Chánh.', 99000, 79000, 35, '/uploads/covers/van-hoc-con-nha-giau.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1797, 'Bỉ Vỏ', 'bi-vo-nguyen-hong', 'Nguyên Hồng', 'Tiểu thuyết hiện thực về cuộc đời Tám Bính và những người sống bên lề xã hội.', 99000, 79000, 35, '/uploads/covers/van-hoc-bi-vo.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1798, 'Rập Rờn Cánh Hạc', 'rap-ron-canh-hac', 'Yasunari Kawabata', 'Tác phẩm văn học Nhật Bản của nhà văn đoạt giải Nobel Yasunari Kawabata.', 109000, 89000, 30, '/uploads/covers/van-hoc-rap-ron-canh-hac.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1799, 'Sống Mòn', 'song-mon-nam-cao', 'Nam Cao', 'Tiểu thuyết về cuộc sống quẩn quanh và những khát vọng của người trí thức nghèo.', 89000, 69000, 35, '/uploads/covers/van-hoc-song-mon.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1800, 'Quán Canh Bò Hầm Của Kẻ Cắp Quá Khứ', 'quan-canh-bo-ham-cua-ke-cap-qua-khu', 'Youngtak Kim', 'Câu chuyện về những con người gặp nhau tại một quán ăn và những ký ức của họ.', 139000, 109000, 30, '/uploads/covers/van-hoc-quan-canh-bo-ham-cua-ke-cap-qua-khu.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1801, 'Hồng Tay Khói Lạnh', 'hong-tay-khoi-lanh', 'Nguyễn Ngọc Tư', 'Tập truyện và tản văn mang giọng kể đặc trưng của Nguyễn Ngọc Tư.', 109000, 89000, 30, '/uploads/covers/van-hoc-hong-tay-khoi-lanh.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1802, 'Ngữ Văn 11 Nâng Cao Tập Một', 'ngu-van-11-nang-cao-tap-mot', 'Bộ Giáo dục và Đào tạo', 'Sách giáo khoa Ngữ văn 11 nâng cao, tập một.', 49000, 42000, 35, '/uploads/covers/van-hoc-ngu-van-11-nang-cao-tap-mot.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1803, 'Hãy Là Tất Cả Hoặc Không Là Gì Cả', 'hay-la-tat-ca-hoac-khong-la-gi-ca', 'XU', 'Tập tản văn và suy ngẫm về lựa chọn, cảm xúc và cách sống.', 139000, 109000, 30, '/uploads/covers/van-hoc-hay-la-tat-ca-hoac-khong-la-gi-ca.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1804, 'Một Họa Sĩ Phù Thế', 'mot-hoa-si-phu-the', 'Kazuo Ishiguro', 'Tiểu thuyết về ký ức, nghệ thuật và những đổi thay của Nhật Bản sau chiến tranh.', 129000, 105000, 30, '/uploads/covers/van-hoc-mot-hoa-si-phu-the.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1805, 'Bước Đường Cùng', 'buoc-duong-cung-nguyen-cong-hoan', 'Nguyễn Công Hoan', 'Tiểu thuyết hiện thực về cuộc sống người nông dân trong xã hội cũ.', 89000, 69000, 35, '/uploads/covers/van-hoc-buoc-duong-cung.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1806, 'Giết Con Chim Nhại', 'giet-con-chim-nhai', 'Harper Lee', 'Tiểu thuyết kinh điển về công lý, lòng trắc ẩn và tuổi thơ ở miền Nam Hoa Kỳ.', 149000, 119000, 30, '/uploads/covers/van-hoc-giet-con-chim-nhai.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1807, 'Tạp Văn Nguyễn Ngọc Tư', 'tap-van-nguyen-ngoc-tu', 'Nguyễn Ngọc Tư', 'Tuyển tập tạp văn với những quan sát gần gũi về con người và miền quê.', 109000, 89000, 30, '/uploads/covers/van-hoc-tap-van-nguyen-ngoc-tu.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1808, 'Tố Tâm', 'to-tam-hoang-ngoc-phach', 'Hoàng Ngọc Phách', 'Tác phẩm tiêu biểu của văn học Việt Nam đầu thế kỷ XX.', 79000, 62000, 35, '/uploads/covers/van-hoc-to-tam.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1809, 'Ngôn Ngữ Của Chúa: Những Bằng Chứng Khoa Học Về Đức Tin', 'ngon-ngu-cua-chua', 'Francis S. Collins', 'Tác giả bàn về mối quan hệ giữa khoa học, đức tin và những khám phá về sự sống.', 159000, 129000, 25, '/uploads/covers/van-hoc-ngon-ngu-cua-chua.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1810, 'Đôi Mắt', 'doi-mat-nam-cao', 'Nam Cao', 'Tập truyện ngắn tiêu biểu của nhà văn Nam Cao.', 79000, 62000, 35, '/uploads/covers/van-hoc-doi-mat.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0),
(1811, 'Chuyện Trò', 'chuyen-tro-cao-huy-thuan', 'Cao Huy Thuần', 'Tập tản văn và đối thoại về con người, văn hóa và đời sống.', 99000, 79000, 30, '/uploads/covers/van-hoc-chuyen-tro.jpg', NULL, NULL, NULL, 1, '2026-11-25 16:18:39.615', '2026-11-25 16:18:39.615', 0);

-- --------------------------------------------------------

--
-- Table structure for table `carts`
--

CREATE TABLE `carts` (
  `id` int(11) NOT NULL,
  `userId` int(11) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `carts`
--

INSERT INTO `carts` (`id`, `userId`, `createdAt`, `updatedAt`) VALUES
(1, 1, '2026-11-17 16:37:36.785', '2026-11-17 16:37:36.785'),
(2, 2, '2026-11-17 16:37:36.792', '2026-11-17 16:37:36.792'),
(5, 5, '2026-11-25 15:19:19.297', '2026-11-25 15:19:19.297');

-- --------------------------------------------------------

--
-- Table structure for table `cart_items`
--

CREATE TABLE `cart_items` (
  `id` int(11) NOT NULL,
  `cartId` int(11) NOT NULL,
  `bookId` int(11) NOT NULL,
  `quantity` int(11) NOT NULL DEFAULT 1,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `cart_items`
--

INSERT INTO `cart_items` (`id`, `cartId`, `bookId`, `quantity`, `createdAt`, `updatedAt`) VALUES
(1, 5, 1674, 1, '2026-11-25 15:26:57.515', '2026-11-25 15:26:57.515'),
(2, 5, 1797, 1, '2026-11-25 16:46:17.025', '2026-11-25 16:46:17.025');

-- --------------------------------------------------------

--
-- Table structure for table `categories`
--

CREATE TABLE `categories` (
  `id` int(11) NOT NULL,
  `name` varchar(191) NOT NULL,
  `slug` varchar(191) NOT NULL,
  `description` text DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `categories`
--

INSERT INTO `categories` (`id`, `name`, `slug`, `description`, `createdAt`, `updatedAt`, `isActive`) VALUES
(1, 'Văn học', 'van-hoc', 'Tiểu thuyết, truyện ngắn và văn học Việt Nam, thế giới', '2026-11-17 16:37:33.256', '2026-11-17 16:37:33.256', 1),
(2, 'Kỹ năng sống', 'ky-nang-song', 'Phát triển bản thân, giao tiếp và kỹ năng học tập', '2026-11-17 16:37:33.262', '2026-11-17 16:37:33.262', 1),
(3, 'Kinh tế', 'kinh-te', 'Kinh doanh, quản trị, tài chính và đầu tư', '2026-11-17 16:37:33.265', '2026-11-17 16:37:33.265', 1),
(4, 'Thiếu nhi', 'thieu-nhi', 'Truyện thiếu nhi và sách giáo dục trẻ em', '2026-11-17 16:37:33.268', '2026-11-17 16:37:33.268', 1),
(5, 'Khoa học', 'khoa-hoc', 'Khoa học tự nhiên, vũ trụ và khám phá', '2026-11-17 16:37:33.271', '2026-11-17 16:37:33.271', 1),
(6, 'Lịch sử', 'lich-su', 'Lịch sử Việt Nam và thế giới', '2026-11-17 16:37:33.274', '2026-11-17 16:37:33.274', 1),
(7, 'Tâm lý', 'tam-ly', 'Tâm lý học và hành vi con người', '2026-11-17 16:37:33.277', '2026-11-17 16:37:33.277', 1),
(8, 'Công nghệ', 'cong-nghe', 'Lập trình, phần mềm và công nghệ thông tin', '2026-11-17 16:37:33.281', '2026-11-17 16:37:33.281', 1),
(9, 'Ngoại ngữ', 'ngoai-ngu', 'Tiếng Anh, tiếng Nhật và các ngoại ngữ khác', '2026-11-17 16:37:33.284', '2026-11-17 16:37:33.284', 1);

-- --------------------------------------------------------

--
-- Table structure for table `contact_messages`
--

CREATE TABLE `contact_messages` (
  `id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(160) NOT NULL,
  `subject` varchar(100) NOT NULL,
  `message` text NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `orders`
--

CREATE TABLE `orders` (
  `id` int(11) NOT NULL,
  `orderCode` varchar(191) NOT NULL,
  `userId` int(11) NOT NULL,
  `recipientName` varchar(191) NOT NULL,
  `recipientPhone` varchar(191) NOT NULL,
  `shippingAddress` varchar(191) NOT NULL,
  `paymentMethod` enum('COD','VNPAY','MOMO','BANKING') NOT NULL DEFAULT 'COD',
  `paymentStatus` enum('UNPAID','PAID','FAILED') NOT NULL DEFAULT 'UNPAID',
  `orderStatus` enum('PENDING','PROCESSING','SHIPPED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `totalPrice` double NOT NULL,
  `note` text DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL,
  `clientRequestId` varchar(191) DEFAULT NULL,
  `codCollectedAt` datetime(3) DEFAULT NULL,
  `codCollectedById` int(11) DEFAULT NULL,
  `requestHash` char(64) DEFAULT NULL,
  `totalPriceExact` decimal(24,3) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `order_items`
--

CREATE TABLE `order_items` (
  `id` int(11) NOT NULL,
  `orderId` int(11) NOT NULL,
  `bookId` int(11) NOT NULL,
  `quantity` int(11) NOT NULL,
  `price` double NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `priceExact` decimal(24,3) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `order_status_history`
--

CREATE TABLE `order_status_history` (
  `id` int(11) NOT NULL,
  `orderId` int(11) NOT NULL,
  `fromStatus` enum('PENDING','PROCESSING','SHIPPED','DELIVERED','CANCELLED') DEFAULT NULL,
  `toStatus` enum('PENDING','PROCESSING','SHIPPED','DELIVERED','CANCELLED') NOT NULL,
  `changedById` int(11) DEFAULT NULL,
  `changedByRole` varchar(20) NOT NULL,
  `note` varchar(255) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `reviews`
--

CREATE TABLE `reviews` (
  `id` int(11) NOT NULL,
  `userId` int(11) NOT NULL,
  `bookId` int(11) NOT NULL,
  `rating` int(11) NOT NULL DEFAULT 5,
  `comment` text DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `email` varchar(191) NOT NULL,
  `password` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `phone` varchar(191) DEFAULT NULL,
  `address` varchar(191) DEFAULT NULL,
  `avatar` varchar(191) DEFAULT NULL,
  `role` enum('CUSTOMER','ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL,
  `lockedAt` datetime(3) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `email`, `password`, `name`, `phone`, `address`, `avatar`, `role`, `createdAt`, `updatedAt`, `lockedAt`) VALUES
(1, 'admin@example.com', '$2b$10$auq328Vc8.LTkrfPTH4OaOKtmh7nSkg7cNtm/H57MwKeIxzWDotzS', 'Admin', NULL, NULL, NULL, 'ADMIN', '2026-11-17 16:37:33.178', '2026-11-17 16:37:33.178', NULL),
(2, 'customer@example.com', '$2b$10$mwcYpbFe0yq/WePJ2dqhfOY/voAxprrIW4TPzi/1iDGZY0RfBC4li', 'Khách hàng', NULL, NULL, NULL, 'CUSTOMER', '2026-11-17 16:37:33.247', '2026-11-17 16:37:33.247', NULL),
(5, 'voductin789@gmail.com', '$2b$12$bEn17SYjEP/ae6E/mkM9uuTEumO6fr39jp7k3.iob8tLBW/HFkMC2', 'voductin', NULL, NULL, NULL, 'CUSTOMER', '2026-11-25 15:19:19.297', '2026-11-25 15:19:19.297', NULL);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `auth_sessions`
--
ALTER TABLE `auth_sessions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `auth_sessions_userId_idx` (`userId`),
  ADD KEY `auth_sessions_expiresAt_idx` (`expiresAt`);

--
-- Indexes for table `books`
--
ALTER TABLE `books`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `books_slug_key` (`slug`),
  ADD KEY `books_categoryId_fkey` (`categoryId`);

--
-- Indexes for table `carts`
--
ALTER TABLE `carts`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `carts_userId_key` (`userId`);

--
-- Indexes for table `cart_items`
--
ALTER TABLE `cart_items`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `cart_items_cartId_bookId_key` (`cartId`,`bookId`),
  ADD KEY `cart_items_bookId_fkey` (`bookId`);

--
-- Indexes for table `categories`
--
ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `categories_name_key` (`name`),
  ADD UNIQUE KEY `categories_slug_key` (`slug`);

--
-- Indexes for table `contact_messages`
--
ALTER TABLE `contact_messages`
  ADD PRIMARY KEY (`id`),
  ADD KEY `contact_messages_createdAt_idx` (`createdAt`);

--
-- Indexes for table `orders`
--
ALTER TABLE `orders`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `orders_orderCode_key` (`orderCode`),
  ADD UNIQUE KEY `orders_userId_clientRequestId_key` (`userId`,`clientRequestId`),
  ADD KEY `orders_userId_fkey` (`userId`);

--
-- Indexes for table `order_items`
--
ALTER TABLE `order_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `order_items_bookId_fkey` (`bookId`),
  ADD KEY `order_items_orderId_fkey` (`orderId`);

--
-- Indexes for table `order_status_history`
--
ALTER TABLE `order_status_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `order_status_history_orderId_createdAt_idx` (`orderId`,`createdAt`);

--
-- Indexes for table `reviews`
--
ALTER TABLE `reviews`
  ADD PRIMARY KEY (`id`),
  ADD KEY `reviews_bookId_fkey` (`bookId`),
  ADD KEY `reviews_userId_fkey` (`userId`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `users_email_key` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `books`
--
ALTER TABLE `books`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1812;

--
-- AUTO_INCREMENT for table `carts`
--
ALTER TABLE `carts`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `cart_items`
--
ALTER TABLE `cart_items`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `categories`
--
ALTER TABLE `categories`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `contact_messages`
--
ALTER TABLE `contact_messages`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `orders`
--
ALTER TABLE `orders`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `order_items`
--
ALTER TABLE `order_items`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `order_status_history`
--
ALTER TABLE `order_status_history`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `reviews`
--
ALTER TABLE `reviews`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `auth_sessions`
--
ALTER TABLE `auth_sessions`
  ADD CONSTRAINT `auth_sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `books`
--
ALTER TABLE `books`
  ADD CONSTRAINT `books_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `categories` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `carts`
--
ALTER TABLE `carts`
  ADD CONSTRAINT `carts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `cart_items`
--
ALTER TABLE `cart_items`
  ADD CONSTRAINT `cart_items_bookId_fkey` FOREIGN KEY (`bookId`) REFERENCES `books` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `cart_items_cartId_fkey` FOREIGN KEY (`cartId`) REFERENCES `carts` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `orders`
--
ALTER TABLE `orders`
  ADD CONSTRAINT `orders_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `order_items`
--
ALTER TABLE `order_items`
  ADD CONSTRAINT `order_items_bookId_fkey` FOREIGN KEY (`bookId`) REFERENCES `books` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `order_items_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `order_status_history`
--
ALTER TABLE `order_status_history`
  ADD CONSTRAINT `order_status_history_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `reviews`
--
ALTER TABLE `reviews`
  ADD CONSTRAINT `reviews_bookId_fkey` FOREIGN KEY (`bookId`) REFERENCES `books` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `reviews_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
