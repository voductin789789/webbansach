# BookStore · Khôi phục vận hành trên Windows

Ngày 24/11/2026. Nghiệm thu trên Windows, Node.js 24.21.0, Prisma 6.19.3 và dịch vụ MySQL 8.0.46 cài trực tiếp trên laptop. Backend và Frontend được khởi động bằng `npm run dev` và để chạy sau khi kiểm tra.

| Thành phần | Địa chỉ và kết quả |
| --- | --- |
| Website | [localhost:5173](http://localhost:5173) và [127.0.0.1:5173](http://127.0.0.1:5173) |
| Backend | [localhost:3000/api](http://localhost:3000/api/health) và [127.0.0.1:3000/api](http://127.0.0.1:3000/api/health) |
| Health | `GET /api/health` → HTTP 200, `OK` |
| Readiness | `GET /api/ready` → HTTP 200, `READY` |
| Catalog | HTTP 200, 1.000 sách và 9 danh mục. Cả 1.000 URL ảnh bìa phản hồi HTTP 200 qua Vite với MIME ảnh. |

## Nguyên nhân và cách sửa

Đã đối chiếu lịch sử Git, commit `b0a1175` đang là HEAD, diff mã nguồn trong workspace, schema, migration, cấu hình môi trường, Prisma Client, tài liệu và log nghiệm thu sáu giai đoạn. [Báo cáo audit trước đó](FINAL_AUDIT_REPORT.md) có ma trận hợp đồng API và kết quả từng giai đoạn.

| Triệu chứng | Bằng chứng và cách khắc phục |
| --- | --- |
| Prisma CLI truy cập được MySQL nhưng readiness trả 503 | Chính Prisma Client của ứng dụng chạy thành công `SELECT 1` trước và sau migration. Dotenv đã nạp trước khi client truy vấn, URL trỏ đúng `localhost:3306/bookstore`. Trước migration, bảng `auth_sessions` trả `P2021` và cột `orders.totalPriceExact` trả `P2022`. Các truy vấn này được thêm cùng tính năng phiên và tiền Decimal, còn schema thật dừng ở baseline. |
| Danh mục tải được nhưng trang chủ báo lỗi | API danh mục trả 200. Truy vấn catalog bằng Prisma Client mới cần `books.stockVersion`; log API ghi `P2022`. Đồng bộ schema khôi phục API sách. Backend hiện trả lỗi 503 đã khử chi tiết khi thiếu bảng hoặc cột, và readiness ghi mã Prisma an toàn vào log, kiểm tra thêm các cột phiên, tồn kho, COD và tiền chính xác. |
| Trình duyệt gọi trực tiếp API từ một trong hai hostname bị chặn CORS | `Backend/.env` chỉ liệt kê `http://localhost:5173`. Đã thêm `http://127.0.0.1:5173` vào cấu hình cục bộ và mẫu, rồi xác minh preflight trên Chrome cho cả hai origin và từ chối cấp CORS cho origin ngoài danh sách. |
| Frontend cục bộ bỏ qua proxy do cấu hình cũ | `Frontend/.env` vẫn đặt URL tuyệt đối của Backend từ bản cũ. Đã chuyển sang `VITE_API_URL=/api` để Vite chuyển tiếp cả API và ảnh theo cùng origin. Vite báo lỗi rõ nếu cổng 5173 bận. |
| Build Backend trong khi Backend đang phục vụ gặp `EPERM` trên Windows | Tiến trình đang giữ DLL Prisma. Dừng Backend rồi chạy lại build đã tạo client và biên dịch thành công. Frontend build thành công, sau đó cả hai tiến trình dev được khởi động lại. |

## Migration và bảo toàn dữ liệu

1. `db:verify baseline` trước nâng cấp trả `No difference detected`. Đã kiểm kê bảng, cột, loại dữ liệu, index và khóa ngoại qua `information_schema`. Các checkpoint `inventory`, `orders`, `sessions` và `current` đều cho thấy sai khác phù hợp với các tính năng còn thiếu. Prisma chưa có lịch sử migration cho database này.
2. Sao lưu bằng `mysqldump` trong một transaction nhất quán. Dump 486.695 byte, SHA-256 `3c11f87964b97023f46b32497018a33ce23e506b46d1775e085c563b441b9298`. Bản sao lưu cục bộ tại `.local-backups/bookstore-2026-11-24/bookstore-before-migration.sql` chứa dữ liệu ứng dụng và được Git bỏ qua. Checksum đã được xác minh lại sau khi chuyển thư mục.
3. Khôi phục dump vào schema riêng `bookstore_runtime_rehearsal_97e4b69a` trên MySQL Windows. `db:verify baseline` khớp trên bản khôi phục. Đã thử ghi lịch sử baseline và chạy bốn migration trên bản sao. `db:verify current` khớp, và SHA-256 của dữ liệu theo toàn bộ cột cũ, sắp theo ID, vẫn trùng trên cả 10 bảng.
4. Sau xác nhận của người dùng, dừng Backend, kiểm tra lại checksum của dump và bảng gốc, xác minh lại baseline, rồi mới cập nhật `bookstore` thực tế. `db:status` báo schema mới nhất, `db:verify current` trả `No difference detected`, và cả năm mục lịch sử đã hoàn tất.

| Migration | Thao tác trên `bookstore` |
| --- | --- |
| `20261124000000_baseline` | Ghi nhận bằng `migrate resolve --applied` sau khi xác minh cấu trúc. |
| `20261124000100_stock_version` | Thêm phiên bản tồn kho, mặc định 0 cho sách cũ. |
| `20261124000200_order_requests_and_cod` | Thêm hash yêu cầu và trường thu COD. Chuyển unique index từ `clientRequestId` sang `(userId, clientRequestId)`. |
| `20261124000300_auth_sessions` | Tạo bảng phiên và thêm trường khóa tài khoản. |
| `20261124000400_exact_order_amounts` | Thêm cột Decimal nullable. Các giá trị tiền lịch sử ở cột cũ được giữ nguyên. |

Giá trị của **mọi dòng trong các cột gốc** trùng checksum trước và sau diễn tập, và trước và sau cập nhật thật.

| Bảng | Số dòng được bảo toàn |
| --- | ---: |
| `books` | 1.000 |
| `categories` | 9 |
| `users` | 6 |
| `carts` | 6 |
| `cart_items` | 0 |
| `orders` | 9 |
| `order_items` | 10 |
| `order_status_history` | 28 |
| `reviews` | 0 |
| `contact_messages` | 0 |

Bảng `auth_sessions` mới có 0 dòng ngay sau nâng cấp. Phiên còn lưu từ phiên bản trước cần đăng nhập lại. Hồ sơ cục bộ cùng bản sao lưu có `rehearsal.json`, `live-migration.json` và `bookstore-schema.tsv`.

## Phạm vi nghiệm thu

Chrome dùng hai ngữ cảnh riêng để kiểm tra chỉ đọc trực tiếp trên `bookstore`. Các ca ghi dữ liệu được chạy bằng backend thật trên instance MySQL test riêng, với upload và tài khoản test tạm thời. Không có tài khoản thử nghiệm lâu dài trên database thật được cấp trong đợt này.

| Mã | Kiểm tra | Kết quả | Bằng chứng |
| --- | --- | --- | --- |
| TC01 | Khởi động Backend | PASS | `npm run dev` mở cổng 3000 và phục vụ API thật. |
| TC02 | Khởi động Frontend | PASS | `npm run dev` mở cổng 5173 và phục vụ React. |
| TC03 | Health | PASS | HTTP 200 trên cả hai địa chỉ. |
| TC04 | Readiness | PASS | HTTP 200 sau khi cập nhật schema trên cả hai địa chỉ. |
| TC05 | Prisma Client truy vấn MySQL | PASS | `SELECT 1` và các truy vấn đếm trả dữ liệu thật. |
| TC06 | Trang chủ hiển thị sách | PASS | Chrome đối chiếu tám tựa sách với phản hồi API `bookstore` trên mỗi địa chỉ. |
| TC07 | Danh mục | PASS | Chrome đối chiếu đủ chín danh mục từ API thật. |
| TC08 | Tìm kiếm | PASS | Chrome tìm thấy tựa sách đã chọn trên cả hai địa chỉ, API trả đúng ID. |
| TC09 | Chi tiết và ảnh | PASS | Chrome đọc chi tiết và giải mã ảnh bìa trên cả hai địa chỉ. Kiểm tra bổ sung cả 1.000 URL ảnh qua Vite. |
| TC10 | Đăng ký | PASS | Chrome R05 nhận HTTP 201 và MySQL test lưu hash bcrypt. |
| TC11 | Đăng nhập Customer | PASS | Chrome R05 đăng nhập lại tài khoản vừa đăng ký và dùng trang hồ sơ. |
| TC12 | Thêm, sửa, xóa giỏ | PASS | Chrome R05 đối chiếu lần lượt số lượng 1, 3, 0 và 3 trong MySQL test. |
| TC13 | Checkout và đặt COD | PASS | Chrome R05 tạo đơn COD `UNPAID`, số lượng và tổng tiền chính xác. |
| TC14 | Lịch sử đơn Customer | PASS | Chrome R05 thấy mã đơn trong danh sách và trạng thái thanh toán trong chi tiết. |
| TC15 | Đăng nhập Admin | PASS | Chrome R05 đăng nhập và thao tác với các route Admin. |
| TC16 | Dashboard | PASS | Ca Chrome Dashboard và tích hợp Giai đoạn 5 đối chiếu tổng, tám đơn gần nhất và các nhóm doanh thu từ hơn 100 đơn. |
| TC17 | Quản lý sách | PASS | Chrome R05 tạo và sửa sách, đối chiếu giá và mô tả trong MySQL test. |
| TC18 | Quản lý danh mục | PASS | Chrome R05 tạo, ẩn và hiển thị lại danh mục, đối chiếu kết quả trên storefront và MySQL test. |
| TC19 | Quản lý tồn kho | PASS | Chrome R05 xử lý phiên bản cũ với 409 và tải tồn mới. Tích hợp R01 xác nhận chỉ một cập nhật đồng thời thành công. |
| TC20 | Quản lý đơn | PASS | Chrome R05 mở lịch sử, duyệt các trạng thái và đối chiếu từng bước trong MySQL test. |
| TC21 | Xác nhận thu COD | PASS | Chrome R05 kiểm tra `PAID`, thời gian thu và mức tăng doanh thu đúng 45.000,375 ₫. Tích hợp R03 kiểm tra ghi nhận một lần. |
| TC22 | Quản lý người dùng | PASS | Chrome kiểm tra tìm kiếm, khóa và mở khóa. R07 kiểm tra đổi vai trò và thu hồi phiên. |
| TC23 | Phiên và đăng xuất | PASS | Chrome kiểm tra đổi mật khẩu, đăng xuất và phiên giữa các tài khoản. Backend kiểm tra JWT hết hạn và thu hồi. |
| TC24 | Upload ảnh | PASS | Chrome R05 upload ảnh qua Admin, server mã hóa WebP và trình duyệt hiển thị ảnh. |
| TC25 | CORS | PASS | Chrome gửi preflight tới Express thành công trên cả hai origin. Origin ngoài danh sách thiếu header cho phép. |
| TC26 | API 500/503 ngoài ca chủ đích | PASS | Sau migration, Chrome không ghi nhận API 5xx trên các trang thật đã kiểm tra. Hồi quy xác nhận 503 trong ca chủ động dừng MySQL test. |
| TC27 | Console JavaScript | PASS | Chrome không ghi nhận lỗi JavaScript nghiêm trọng trên cả hai origin trong lượt kiểm tra cuối. |
| TC28 | Hai hostname | PASS | Chrome tải và render React trên `localhost:5173` và `127.0.0.1:5173`. |
| TC29 | Dữ liệu cũ | PASS | Số dòng và SHA-256 của mọi giá trị gốc khớp trên cả 10 bảng. |
| TC30 | Khởi động lại | PASS | Đã dừng và khởi động lại hai tiến trình dev. Chrome và các probe chạy trên hai tiến trình khởi động lại. |

Lượt smoke Chrome đầu tiên chạm timeout 6,5 giây khi chờ sự kiện tải toàn bộ trang chủ, dù nội dung sách sau đó đã render. Lượt xác minh cuối chờ DOM sẵn sàng và xác nhận trực tiếp React cùng dữ liệu thật trên cả hai origin.

### Hồi quy sáu giai đoạn

| Bộ kiểm thử | PASS | FAIL | SKIP |
| --- | ---: | ---: | ---: |
| API tích hợp trên MySQL 8.0.46 cô lập | 75 | 0 | 0 |
| Chrome với bản build Frontend, API thật và MySQL cô lập | 20 | 0 | 0 |
| **Tổng** | **95** | **0** | **0** |

Runner kết thúc mã 0. Tệp `verification-results.json` trong hồ sơ sao lưu cục bộ giữ tên và kết quả từng ca hồi quy cùng kết quả Chrome trên hai origin. Các log thô và công cụ tạm đã được dọn sau nghiệm thu. Ngoài 95 ca này, runner còn xác nhận các đường nâng cấp từ schema rỗng, baseline, inventory, orders và sessions, phát hiện DDL dở dang và kiểm tra phản hồi khi ngắt riêng MySQL test.

Các cải tiến qua sáu giai đoạn tiếp tục hoạt động sau khi đồng bộ schema và được bao phủ bởi hồi quy. Chúng gồm TypeScript/Prisma, JWT và thu hồi phiên, phân quyền Customer/Admin, cập nhật tồn kho theo phiên bản, transaction và rollback đặt hàng, kiểm tra giá và idempotency, COD, visibility danh mục, giỏ theo phiên, upload an toàn, rate limit, xử lý lỗi, dashboard, tác giả, người dùng, cài đặt và tiền Decimal.

Trong đợt dọn thư mục tạm, Backend được khôi phục dependency từ lockfile vì thiếu `tsx` trong bản cài cục bộ. Prisma Client được tạo lại và cả hai tiến trình chạy bằng `npm run dev`. Sau khi dọn, `db:verify current` tiếp tục khớp. Chrome xác nhận trang chủ, chi tiết và ảnh bìa trên cả hai địa chỉ, cùng với health và readiness HTTP 200.

## Các file cập nhật

- `Backend/src/config/prisma.ts`, `Backend/src/routes/index.ts`, `Backend/src/middlewares/error.middleware.ts` bổ sung chẩn đoán và xử lý thiếu schema.
- `Backend/.env.example` cập nhật mẫu CORS. `Backend/.env` và `Frontend/.env` cập nhật giá trị cục bộ và được Git bỏ qua.
- `Frontend/vite.config.ts` giữ cổng Vite cố định ở 5173.
- `README.md` cập nhật cách khởi động và cấu hình local.
- `FINAL_RUNTIME_FIX_REPORT.md` ghi kết quả và vị trí bản sao lưu, bằng chứng migration.

## Khởi động những lần sau

Đảm bảo dịch vụ Windows `MySQL80` đang chạy. Từ thư mục gốc, mở hai terminal PowerShell:

**Backend**

```powershell
cd Backend
npm.cmd run dev
```

**Frontend**

```powershell
cd Frontend
npm.cmd run dev
```

Có thể viết `npm run dev` nếu chính sách PowerShell cho phép chạy shim `npm.ps1`. Mở [website](http://localhost:5173) và kiểm tra [readiness](http://localhost:3000/api/ready). Cấu hình JWT, kết nối MySQL và lịch sử migration đã được lưu cho các lần khởi động sau.
