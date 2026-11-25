# BookStore · Final audit và bàn giao

Ngày 24/11/2026. Phạm vi là workspace hiện tại, React/Vite production, Express/Prisma và MySQL 8 thử nghiệm. Bản sao nghiệm thu chứa mã đang làm việc và lockfile, dựng lại dependency từ đầu. **RELEASE READY cho local** với 95 bài tự động PASS. Nghiệm thu staging đích và backup BookStore thực tế vẫn BLOCKED.

## 1. Executive summary

Ca có hai yêu cầu cùng chờ MySQL phát hiện hai Admin cùng ghi thành công với một `stockVersion`. Đã chuyển điều kiện phiên bản vào lệnh SQL cập nhật nguyên tử. Ca chạy lại có một `200`, một `409` và phiên bản tăng đúng một lần.

Audit cũng phát hiện form Admin chưa nối API multipart, ô giá chỉ chấp nhận số nguyên và thiếu đường dẫn đến trang Người dùng, Cài đặt, Tác giả. Trang chi tiết đơn hiển thị nút hủy sai quyền. Trang hồ sơ cho phép gõ trước khi dữ liệu cũ tải xong và ghi đè kiểu ID trong phiên khi lưu. Checkout đọc số lượng giỏ trước khi giữ khóa dòng. Hai tài khoản đăng nhập đồng thời có thể nhận xung đột InnoDB khi dọn phiên hết hạn. Đã sửa luồng này và chuẩn hóa dữ liệu hồ sơ, cùng với phản hồi `400` khi API ghi giỏ thiếu body.

Kết quả chạy cuối, giới hạn và quyết định phát hành được ghi ở mục 6–12 và 18. Không commit, push, merge hoặc triển khai công khai.

## 2. Đối chiếu 20 vấn đề ban đầu

| # | Vấn đề | Trạng thái | Tệp và dòng | Bằng chứng và rủi ro |
| --- | --- | --- | --- | --- |
| 1 | Backend TypeScript build | FIXED | `Backend/package.json:8`, `Backend/tsconfig.json:11` | Windows clean build tạo Prisma Client rồi biên dịch strict. |
| 2 | JWT fallback | FIXED | `Backend/src/config/env.ts:41`, `Backend/src/utils/jwt.ts:1` | Hồi quy startup từ chối khóa thiếu/yếu/mẫu. Mỗi môi trường vẫn cần cấp và quản lý khóa riêng. |
| 3 | Admin mặc định | FIXED | `Backend/scripts/create-admin.ts:5`, `Backend/scripts/reset-default-admin.ts:5` | Hồi quy provisioning dùng fixture. Luồng demo yêu cầu development opt-in và mật khẩu riêng. |
| 4 | MySQL readiness | FIXED | `Backend/src/routes/index.ts:21–35` | Health theo tiến trình, readiness kiểm tra bảng phiên và cột Decimal. Bằng chứng outage ở mục 11. |
| 5 | Migration và cross-platform | PARTIAL | `Backend/package.json:11–13`, `Backend/scripts/verify-db-checkpoint.cjs:7`, `compose.yaml:1` | Schema thử nghiệm có chuỗi 5 migration. Dữ liệu BookStore thật cần bản backup riêng để diễn tập. |
| 6 | Partial update làm mất stock | FIXED | `Backend/src/validators/book.validator.ts:30–35`, `Backend/src/services/book.service.ts:143–164` | Tests tồn kho TC01–TC06 kiểm tra default khi tạo, giữ stock khi sửa tên/giá, số 0 hợp lệ và số âm/lẻ bị từ chối. |
| 7 | Lost update | FIXED | `Backend/src/services/book.service.ts:143–164`, `Backend/src/services/order.service.ts:145–205` | Kiểm tra phiên bản và giảm có điều kiện. R01 và kiểm thử tồn kho cũ có MySQL lock wait thật. |
| 8 | Giá checkout và idempotency | FIXED | `Backend/src/services/order.service.ts:123–142,182–219`, `Frontend/src/pages/CheckoutPage.tsx:63,114–175` | Chrome đổi giá và retry cùng payload sau mất phản hồi. Decimal và transaction được kiểm tra bằng MySQL. Recovery dựa vào sessionStorage trong cùng tab. |
| 9 | Phương thức thanh toán và COD | FIXED | `Backend/src/routes/order.routes.ts:12,21`, `Backend/src/services/order.service.ts:289–301` | Checkout chỉ tạo COD. Bản ghi phương thức lịch sử được giữ. Xác nhận lặp chỉ ghi tiền một lần. |
| 10 | Category visibility | FIXED | `Backend/src/services/book.service.ts:20,67,90,110`, `Backend/src/services/order.service.ts:164–170` | API public, storefront, giỏ và checkout áp dụng visibility. R02 kiểm tra thay đổi trong khi checkout đang chờ khóa. |
| 11 | Cart session isolation | FIXED | `Frontend/src/api/session.ts:9–19`, `Frontend/src/api/httpClient.ts:46–60`, `Backend/src/routes/cart.routes.ts:8–17`, `Backend/src/services/order.service.ts:261–279` | Chrome kiểm tra chuyển tài khoản và phản hồi đến trễ. R08 kiểm tra checkout trừ theo số lượng mới nhất sau khi chờ khóa. |
| 12 | Upload security | FIXED | `Backend/src/routes/book.routes.ts:19–33`, `Backend/src/middlewares/upload.middleware.ts:8–69`, `Backend/src/app.ts:25–41` | Kiểm tra quyền, dung lượng/định dạng, Sharp, MIME, ảnh cũ và cleanup khi DB từ chối. Form Admin gọi multipart thật. |
| 13 | Rate limiting và password policy | PARTIAL | `Backend/src/middlewares/rateLimit.ts:5–20`, `Backend/src/validators/auth.validator.ts:1`, `Frontend/src/api/passwordPolicy.ts:1–14` | Hồi quy quota, ranh giới 72 byte và mật khẩu cũ. Quota hiện lưu trong từng tiến trình. |
| 14 | JWT session revocation | FIXED | `Backend/src/middlewares/auth.middleware.ts:7`, `Backend/src/controllers/auth.controller.ts:10–24`, `Backend/src/services/auth.service.ts:13–63`, `Backend/src/services/admin.service.ts:8–31`, `Frontend/src/providers/AuthProvider.tsx:27` | Phiên bị thu hồi sau logout, đổi mật khẩu, khóa hoặc đổi vai trò. Bearer token còn trong sessionStorage theo thiết kế phiên tab. |
| 15 | Xử lý lỗi API | FIXED | `Backend/src/middlewares/error.middleware.ts:11–51`, `Backend/src/utils/response.ts:20` | Hồi quy lỗi nghiệp vụ, 503 và lỗi DB đã khử dữ liệu nội bộ. Kiểm tra thêm log gateway ở môi trường đích. |
| 16 | Dependency security | PARTIAL | `Backend/package.json:23–51`, `Frontend/package-lock.json:6` | Cả Backend và Frontend báo 0 ở audit đầy đủ và production. Prisma 6 đã hết hỗ trợ từ 19/11/2026. [Vòng đời Prisma](https://www.prisma.io/docs/orm/release-status) |
| 17 | Repository cleanup | FIXED | `.gitignore:1–22`, `Frontend/index.html:1` | 1.202 mục trong index từ đợt dọn trước. Kiểm tra Git index và cài từ bản sao sạch. |
| 18 | API URL và CORS production | FIXED | `Frontend/src/api/httpClient.ts:12–22`, `Frontend/vite.config.ts:5–25`, `Backend/src/app.ts:10–20`, `docker/nginx.conf:7–25` | Chrome sử dụng API cùng origin, kiểm tra CSP production và ảnh. Allowlist được thử với hai origin hợp lệ và origin ngoài danh sách. |
| 19 | Dashboard accuracy | FIXED | `Backend/src/services/admin.service.ts:49–84`, `Frontend/src/pages/admin/AdminDashboard.tsx:23–42` | Fixture 130 đơn kiểm tra tổng, bucket COD, không cộng đơn hủy và danh sách gần đây 8 dòng. |
| 20 | Placeholder và automated tests | FIXED | `Frontend/src/App.tsx:68–81`, `Frontend/src/pages/AuthorsPage.tsx:35`, `Frontend/src/pages/admin/AdminUsers.tsx:30`, `Frontend/src/pages/admin/AdminSettings.tsx:16`, `Backend/tests/run-isolated-mysql.cjs:212` | Tác giả, Người dùng, Settings đã nối API thật và có đường dẫn điều hướng. Ma trận dưới đây ghi hợp đồng API. |

## 3. Chức năng Customer

- Catalog, tìm tên, lọc danh mục, tác giả, chi tiết và ảnh, điều hướng trực tiếp, back và reload.
- Đăng ký và đăng nhập, cô lập giỏ sau khi đổi tài khoản, thêm, sửa số lượng và xóa.
- Checkout COD, xác nhận lại khi giá đổi, retry cùng payload, danh sách và chi tiết đơn, hủy đơn pending và hoàn kho.
- Hồ sơ, đổi mật khẩu, liên hệ và đăng xuất. Ca xuyên suốt đọc dữ liệu ghi trong MySQL, ca Giai đoạn 4 kiểm tra thu hồi phiên khi đổi mật khẩu.

## 4. Chức năng Admin

- Dashboard có hơn 100 đơn, danh sách và lịch sử đơn, duyệt lần lượt và xác nhận COD.
- Tạo sách cùng upload, chỉnh mô tả/giá/tồn, tải lại tồn kho khi phiên bản cũ. Quản lý và bật/tắt danh mục.
- Danh sách người dùng, tìm/lọc, khóa/mở khóa và đổi vai trò. API bảo vệ Admin cuối dưới request đồng thời. Settings lưu visibility. Đăng xuất thu hồi phiên.

## 5. Ma trận Frontend và Backend

Tiền tố API là `/api`. Các API nghiệp vụ thường trả `{ success, data, message?, pagination? }`. Logout trả 204, probe health/readiness trả JSON trạng thái riêng. Định tuyến Frontend ở `Frontend/src/App.tsx:56–88`. Phân quyền được kiểm tra ở Backend.

| Route Frontend | Quyền | API gọi và hợp đồng chính |
| --- | --- | --- |
| `/` | Public | GET `/books?page=1&limit=8`, GET `/categories` → danh sách sách và danh mục. |
| `/books`, `/categories/:slug` | Public | GET `/categories` để đối chiếu slug. GET `/books` với `page,limit,search,categoryId,sortBy,sortOrder` → trang catalog. |
| `/books/:id` | Public | GET `/books/:id` và GET `/books?categoryId=…` → chi tiết và sách liên quan. Thêm giỏ qua provider. |
| `/categories` | Public | GET `/categories` → danh mục hoạt động. |
| `/authors` | Public | GET `/authors?search=…&page=…` → `{ authors, hasMore }`. GET `/books?author=…` → trang sách. |
| `/cart` | Guest/đăng nhập | Guest tạm trong tab. GET `/cart`. POST `/cart/items` với `bookId,quantity`. PATCH `/cart/items/:bookId` với `quantity`. DELETE `/cart/items/:bookId`. POST `/cart/merge` với `items` → giỏ của phiên. |
| `/checkout` | Đăng nhập | GET `/auth/me`, GET `/books/:id`, POST `/orders` với người nhận, địa chỉ, COD, `clientRequestId`, `items[].expectedUnitPrice` → đơn hoặc 409. |
| `/profile` | Đăng nhập | GET `/auth/me`, PUT `/auth/profile` với `name,phone,address`. PUT `/auth/password` với `currentPassword,newPassword`. GET `/orders/my-orders` cho các bộ đếm. |
| `/my-orders` | Đăng nhập | GET `/orders/my-orders` → đơn của tài khoản. Lọc trạng thái ở client. |
| `/my-orders/:id` | Chủ đơn/Admin | GET `/orders/:id` → dòng hàng và lịch sử. PATCH `/orders/:id/cancel` dành cho chủ đơn đủ điều kiện. |
| `/login` | Public | POST `/auth/login` với `email,password` → `{user,token}`. |
| `/register` | Public | POST `/auth/register` với `name,email,password,phone?` → `{user,token}`. |
| `/about` | Public | Nội dung thông tin tĩnh. |
| `/contact` | Public | POST `/contact` với `name,email,subject,message` → 201. |
| `/admin` | Admin | Điều hướng đến `/admin/dashboard`. |
| `/admin/dashboard` | Admin | GET `/admin/dashboard` → tổng hợp MySQL và đơn gần đây. |
| `/admin/books` | Admin | GET `/books/admin`, GET `/books/admin/:id`, GET `/categories/admin`. POST `/books`, PUT/DELETE `/books/:id`. JSON hoặc multipart `coverImage`, sửa tồn gửi cả `stockVersion`. |
| `/admin/categories` | Admin | GET `/categories/admin`. POST `/categories`, PUT/DELETE `/categories/:id`. PATCH `/categories/:id/status` với `{isActive}`. |
| `/admin/orders` | Admin | GET `/orders` với phân trang và trạng thái. PATCH `/orders/:id/status` với `{status}`. PATCH `/orders/:id/payment` với `{confirmed:true}`. PATCH `/orders/confirm-all`. |
| `/admin/users` | Admin | GET `/admin/users` với `search,role,state,page,limit`. PATCH `/auth/accounts/:id/lock` với `{locked}`. PATCH `/admin/users/:id/role` với `{role}`. |
| `/admin/settings` | Admin | GET `/categories/admin`. PATCH `/categories/:id/status` với `{isActive}`. |
| `*` | Public | HTML SPA và trang 404 React. Tài liệu HTML trả 200 khi Nginx dùng SPA fallback. |
| Header/Layout | Đăng nhập | POST `/auth/logout` → 204. Gợi ý tìm kiếm dùng GET `/books` và GET `/categories`. |

API đã liệt kê thêm theo mục đích vận hành và tương thích, dù không có màn hình riêng: GET `/health`, GET `/ready`, GET `/books/slug/:slug`, GET `/categories/:id`, GET `/categories/admin/:id`, DELETE `/cart`. Ảnh đọc qua GET `/uploads/*` ngoài prefix API. Các route REST ở `Backend/src/routes/`.

## 6. End-to-End

R05 dùng hai browser context, production bundle, API thật và Prisma đọc MySQL thử nghiệm sau các thao tác ghi. Toàn bộ giao dịch trong bảng sau được thực hiện qua Chrome. R06 và R07 kiểm tra route, responsive, modal và quyền. Hồi quy Chrome kiểm tra giá thay đổi, response bị mất, đổi mật khẩu và request giỏ đến trễ.

| Thao tác R05 | Trước | Sau |
| --- | --- | --- |
| Admin tạo danh mục, tạo sách và tải ảnh | Fixture chưa tồn tại | Danh mục hoạt động, ảnh được mã hóa và phục vụ dưới WebP, tồn 20. |
| Admin sửa thông tin và giá | 14.000,125 ₫, tồn 20 | 15.000,125 ₫, mô tả được lưu, tồn vẫn 20. |
| Customer đăng ký, xác thực, lưu hồ sơ | Tài khoản chưa tồn tại | MySQL có bcrypt hash. Điện thoại và địa chỉ trong hồ sơ được dùng khi checkout. |
| Customer đổi và xóa số lượng | Giỏ chưa có sách này | 1 → 3 → 0 → 3. MySQL xác nhận số lượng trước khi gửi đơn. |
| Đơn COD thứ nhất | Tồn 20, giỏ có 3 | Tồn 17, giỏ hết dòng đã mua. Đơn `PENDING/UNPAID`, 3 cuốn, tổng 45.000,375 ₫. |
| Admin lưu tồn với phiên bản cũ | Admin mở form khi tồn còn 20 | `409 STOCK_CONFLICT`, form đọc lại tồn 17. |
| Admin xử lý và giao | `PENDING/UNPAID` | Lịch sử có bốn trạng thái `PENDING → PROCESSING → SHIPPED → DELIVERED`. Đã giao vẫn chưa thu. |
| Admin thu COD và Customer xem lại | Đã giao và chưa thu | `DELIVERED/PAID`, thời điểm thu hiện hữu, Dashboard tăng đúng 45.000,375 ₫. |
| Đơn thứ hai và hủy | Tồn 17 | Mua 2 còn 15, hủy quay về 17. Đơn thứ hai `CANCELLED`. Từ đầu kịch bản stockVersion tăng tổng cộng 3. |
| Ẩn và mở lại danh mục | Đang hoạt động | Khi ẩn, sách không mua được và đơn cũ vẫn đọc được. Khi bật lại, storefront cho mua. |
| Liên hệ và đăng xuất | Chưa có lời nhắn | MySQL có đúng một lời nhắn fixture. Logout của Customer và Admin nhận 204 và xóa token phía trình duyệt. |

## 7. Concurrency và tính toàn vẹn

Các ca lock wait đọc `performance_schema.data_lock_waits` trên chính instance fixture. Phạm vi gồm hai Customer tranh tồn kho, metadata/stale stock, hai Admin cùng phiên bản, checkout chờ thay đổi danh mục, checkout chờ dòng giỏ, retry và trùng key, rollback, hủy lặp, xác nhận COD lặp, Admin cuối và phiên tab đổi tài khoản.

| Ca | Kết quả quan sát trên MySQL |
| --- | --- |
| Hai Customer tranh kho | Hai waiter, `201/409`, tồn 7 → 2, chỉ một đơn 5 cuốn. |
| Sửa metadata và stockVersion cũ | 50 → 45 sau mua, sửa metadata giữ 45. Bản cũ trả 409 cả khi hủy đưa tồn về 50. |
| Hai Admin sửa cùng phiên bản | R01 thấy hai waiter. Sau sửa SQL, chỉ giá trị của request thành công được ghi. Phiên bản 0 → 1. |
| Cùng idempotency key | Hai waiter, cùng order ID, tồn 2 → 0 và một lần tăng stockVersion. |
| Rollback và hủy | Lỗi dòng chi tiết giữ tồn 9/4, không có đơn/chi tiết/lịch sử mới. Hủy lặp không hoàn lại lần hai. |
| COD đồng thời | R03 thấy hai waiter trên đơn. `200/409`, ghi đúng một người thu, doanh thu tăng 75,375 ₫. |
| Checkout đổi giá hoặc tắt danh mục | Giá đổi trả `409 PRICE_CHANGED` và yêu cầu xác nhận lại. R02 thấy checkout chờ khóa danh mục và bị 409, tồn 20 → 20, không có đơn. |
| Admin cuối | Hai waiter, `200/403`, còn một Admin hoạt động và hạ quyền cuối bị từ chối. |
| Đổi tài khoản và giỏ | Browser xác minh request đang chờ của A không được gửi bằng token B. R08 sửa đồng thời 3 → 5 và checkout mua 3 để lại 2 cuốn, tồn 20 → 17. |

## 8. Security

- **Auth và ownership** · JWT có thời hạn và được gắn với phiên trong DB. Role middleware và dịch vụ quản trị kiểm tra quyền hiện tại. Chi tiết đơn yêu cầu chủ đơn/Admin, hủy đơn yêu cầu chủ đơn. Cần giữ HTTPS và giới hạn proxy tin cậy ở môi trường đích.
- **Dữ liệu đầu vào và upload** · Các route kiểm tra dữ liệu và quyền trước khi ghi. Ảnh raster được giới hạn và mã hóa lại thành WebP. Ảnh SVG cũ được phục vụ với sandbox CSP. Audit TypeScript và audit npm bổ sung cho kiểm thử request.
- **CSP, CORS và log** · Production Vite giới hạn nguồn script, object và base. API dùng allowlist. Lỗi ứng dụng bất ngờ dùng request ID và mã lỗi đã khử chi tiết. Log bên ngoài Express cần được kiểm tra nơi triển khai.
- **Rủi ro production** · Prisma 6 hết hỗ trợ. Rate limit dùng bộ nhớ từng tiến trình. Bearer token trong sessionStorage chịu rủi ro nếu script cùng origin bị chiếm quyền. Checkout recovery theo từng tab và không chuyển sang thiết bị khác. VND ba chữ số là quy ước nội bộ, cần xác nhận trước khi dùng gateway hoặc quy trình đối soát chỉ hỗ trợ đơn vị nguyên. [Vòng đời Prisma](https://www.prisma.io/docs/orm/release-status)

## 9. Migration và backup/restore

Chuỗi version hóa gồm baseline, stock version, order requests/COD, auth sessions, exact amounts. Runner tạo database mới, database baseline có fixture và các database diễn tập độc lập. Bản backup BookStore do người dùng cung cấp chưa có trong phạm vi chạy. **BLOCKED** đối với nghiệm thu dữ liệu thực tế.

| Diễn tập trên MySQL thử nghiệm | Kết quả |
| --- | --- |
| Schema rỗng và baseline có dữ liệu | PASS. Năm migration ghi nhận thành công và `db:verify -- current` không báo drift. |
| Checkpoint `inventory`, `orders`, `sessions` | PASS. Mỗi schema khôi phục dump, áp dụng prefix, xác minh checkpoint, đánh dấu prefix rồi deploy phần còn lại. `db:status` và `db:verify` đều đạt. |
| Lỗi DDL mô phỏng | PASS. Schema fixture lệch bị phát hiện. `migrate deploy` ghi migration lỗi khi gặp cột trùng. Dữ liệu backup được khôi phục vào schema riêng và deploy đủ năm migration. |
| Đối chiếu fixture | PASS. Hash bcrypt, sách/giá, tồn 50, giỏ 3 cuốn, mã/phương thức/trạng thái thanh toán VNPAY `PAID`, tổng và đơn giá 100,125 ₫, lịch sử đơn đều giữ. |

## 10. Hiệu năng và responsive

Mẫu loopback R04 có hơn 1.000 sách, 12 lượt gọi tuần tự mỗi endpoint. Bundle JS chính **283,69 kB**, gzip **95,32 kB**, các trang tải theo chunk riêng. Docker ghi nhận Backend khoảng **90 MiB** ở smoke test. Số đo cục bộ dùng để đối chiếu, chưa phải năng lực tải production.

| API | p50 / p95 cục bộ |
| --- | --- |
| Catalog trang 1 | 11,5 / 16,1 ms |
| Tìm kiếm catalog | 7,7 / 15,8 ms |
| Catalog trang 2 | 9,8 / 15,7 ms |
| Admin users | 4,2 / 8,7 ms |
| Admin orders | 7,1 / 13,3 ms |
| Dashboard | 9,4 / 14,1 ms |

EXPLAIN mẫu dùng `books_categoryId_fkey` khi lọc danh mục và `PRIMARY` khi sắp người dùng theo ID. Tìm kiếm contains và lọc đơn chờ theo thời gian quét bảng trên fixture. Chưa thêm index khi chưa có số đo dữ liệu triển khai. Checkout giảm truy vấn đọc giỏ từng cuốn thành một truy vấn khóa. Các danh sách theo trang dùng các truy vấn quan hệ do Prisma xử lý. GET `/orders/my-orders` còn tải toàn bộ lịch sử của tài khoản.

Chrome phát hiện trang chủ tràn đến 669 px và Dashboard đến 632 px ở chiều rộng 390 px. Header hiện cho thanh tìm kiếm xuống hàng và mở điều hướng trên mobile. Dashboard giữ bảng trong vùng có cuộn ngang. Sau sửa, R06 và R07 kiểm tra 12 route storefront và 6 route Admin ở **1920×1080**, **1366×768**, **768×1024** và **390×844**, gồm mở/đóng modal danh mục và điều hướng mobile.

## 11. Windows và Docker Linux

Windows dùng Node 24.21.0, Prisma 6.19.3, MySQL 8.0.46 trong instance cô lập, Chrome 158.0.8127.88 và Playwright Core 1.65.1. Cài sạch, validate, generate, hai production build và npm audit đều PASS. Sau khi dừng MySQL thử nghiệm, readiness trả `503`, health vẫn `200`, còn catalog và hồ sơ trả `503` với lỗi đã khử chi tiết nội bộ.

Docker Engine Linux 29.8.2 build hai image từ snapshot sạch và khởi động bằng Compose. MySQL áp dụng đủ năm migration. Nginx trả `200` cho health, readiness, HTML SPA, catalog API và ảnh SVG. CORS trả đúng header cho origin hợp lệ. Sau khi tạo lại container, catalog fixture và PNG 90 byte do Sharp ghi vẫn có. MySQL chỉ có mạng nội bộ Compose. Đây là smoke test loopback.

## 12. Tổng số bài

| Nhóm | PASS | FAIL | SKIP | BLOCKED |
| --- | ---: | ---: | ---: | ---: |
| Backend integration trong Node runner | 75 | 0 | 0 | 0 |
| Chrome E2E trong Node runner | 20 | 0 | 0 | 0 |
| **Tổng tự động**, gồm đủ 86 bài hồi quy và 9 bài mới | **95** | **0** | **0** | **0** |
| Nghiệm thu đích cần môi trường/backup riêng | 0 | 0 | 0 | 2 |

Diễn tập schema, probe ngắt MySQL và smoke Compose là bước kiểm tra kịch bản ngoài bộ đếm Node. Kết quả được ghi riêng ở mục 9 và 11 để tránh cộng trùng. Rà soát mã nguồn và ma trận route/API là kiểm tra thủ công. Kết quả lần chạy lại trên Windows/MySQL/Chrome nằm trong [báo cáo khôi phục vận hành](FINAL_RUNTIME_FIX_REPORT.md).

## 13. Tệp thay đổi ở Giai đoạn 6

- `Backend/src/routes/cart.routes.ts`, `Backend/src/services/auth.service.ts`, `Backend/src/services/book.service.ts`, `Backend/src/services/order.service.ts`, `Backend/tests/inventory.integration.test.cjs`, `Backend/tests/run-isolated-mysql.cjs`, `Backend/tests/phase6-migration.cjs`, `Backend/tests/phase6.integration.test.cjs`.
- `Frontend/src/components/layout/AdminLayout.tsx`, `Frontend/src/components/layout/Header.tsx`, `Frontend/src/index.css`, `Frontend/src/pages/admin/AdminBooks.tsx`, `Frontend/src/pages/admin/AdminDashboard.css`, `Frontend/src/pages/OrderDetailPage.tsx`, `Frontend/src/pages/ProfilePage.tsx`, `Frontend/src/providers/AuthProvider.tsx`, `Frontend/tests/phase3.browser.cjs`, `Frontend/tests/phase6.browser-suite.cjs`.
- `README.md`, `FINAL_AUDIT_REPORT.md`.

## 14. Các vấn đề còn tồn tại

Prisma 6 và quota theo replica như mục 8. Catalog tìm bằng contains, dashboard tổng hợp toàn bảng và lịch sử Customer chưa phân trang cần được theo dõi với dữ liệu tăng. Contact lưu MySQL qua API và chưa có màn hình theo dõi lời nhắn cho Admin. Khi API danh mục lỗi riêng, route slug có thể hiển thị trạng thái rỗng vì catalog dùng danh sách danh mục để tra slug. Kiểm thử Chrome có chạy tải lại, back, luồng rỗng, lỗi và retry trọng yếu, cùng smoke trực tiếp các route, với phạm vi ghi ở mục 6 và 10. Cấu hình tách origin, TLS, proxy logs và backup thật phải được đối chiếu với môi trường đích.

## 15. Chạy website

- Node 22.12+ hoặc Node 24, MySQL 8. Chạy `npm ci` trong Backend và Frontend. Tạo cấu hình từ hai file `.env.example`. Dùng `npm run db:deploy` cho schema rỗng, `npm run admin:create` với biến môi trường riêng để cấp Admin. `npm run dev` trong hai terminal để phát triển.
- Production build bằng `npm run build` cho cả hai ứng dụng, `npm start` tại Backend. Frontend phục vụ `Frontend/dist`. Compose và quy trình Windows chi tiết ở [README](README.md).

## 16. Checklist triển khai

- [ ] Nhận bản backup phù hợp và diễn tập khôi phục MySQL/ảnh vào staging riêng. Xác minh checksum và mẫu dữ liệu.
- [ ] Đặt biến môi trường đích, khóa ký riêng, HTTPS, danh sách origin và trusted proxy chính xác. Chốt quy tắc quota theo số replica.
- [ ] Ghi lại baseline/đích migration, dừng writer theo kế hoạch và xác nhận phương án rollback. Dùng `db:verify` trước khi `migrate resolve`.
- [ ] Kiểm tra health/readiness, đăng nhập, storefront, ảnh và một đơn COD có thể đối soát trên staging. Đối chiếu KPI và số lượng dữ liệu.
- [ ] Xử lý Prisma 6 hết hỗ trợ hoặc có quyết định chấp nhận rủi ro bằng văn bản.

## 17. Checklist Git

- [x] Kiểm tra trạng thái Git và diff trước khi sửa. Bảo toàn sửa đổi Giai đoạn 1–5.
- [x] `git diff --check` và `git diff --cached --check` qua. Index hiện có 1.202 mục và giữ 1.000 ảnh bìa đã theo dõi.
- [ ] Khi bàn giao, gộp phần bỏ theo dõi artefact với mã nguồn, migration, tests, README và báo cáo đã review.
- [ ] Xác minh commit dự kiến không chứa secret, `node_modules`, `dist`, log hoặc dump. Người duyệt thực hiện commit và push theo quy trình.

## 18. Go/No-Go

| Môi trường | Quyết định | Căn cứ |
| --- | --- | --- |
| Local Windows và Docker Linux | **GO · RELEASE READY** | Đã chạy production build, kiểm thử MySQL, Chrome, migration/restore fixture và smoke Compose với hai volume. |
| Staging đích | **NO-GO · BLOCKED** | Chưa có staging được chỉ định để xác minh URL, HTTPS, proxy, secret, chính sách quota và dữ liệu diễn tập. Có thể chuyển bản build sang staging sau khi môi trường được cấp. |
| Production | **NO-GO có điều kiện** | Chưa diễn tập trên backup BookStore thực tế và chưa nghiệm thu cấu hình triển khai. Còn quyết định về Prisma 6 hết hỗ trợ và quota khi chạy nhiều replica. |
