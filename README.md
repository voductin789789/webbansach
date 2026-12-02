# WEBSITE BÁN SÁCH TRỰC TUYẾN — BOOKSTORE

> **Tài liệu duy nhất của dự án.** Gộp thông tin từ các README và hướng dẫn trong bản ZIP. Mã nguồn: `Backend` (Node.js, Express, TypeScript, Prisma, MySQL) và `Frontend` (React, Vite, TypeScript).

## 1. Tổng quan

Website hỗ trợ khách xem/tìm sách, giỏ hàng, mua ngay, thanh toán khi nhận hàng (COD), đăng ký/đăng nhập, xem đơn mua và theo dõi tiến trình giao hàng. Admin quản lý sách, danh mục, đơn hàng, tình trạng tồn kho và xem Dashboard.

- Dữ liệu gốc: **1.000 đầu sách / 9 danh mục** trong `Backend/src/data/books.json`.
- Bìa trong `Backend/upload/covers/`: khoảng **1.000 SVG minh họa**, **không phải ảnh bìa nhà xuất bản**. Chỉ thay bằng bìa xác thực đúng sách.
- Một số tên tác giả/mô tả chưa được xác minh (tài liệu trước ghi **778 sách** có tác giả “Đang cập nhật”). Không tự suy ra tác giả thật từ bìa minh họa. Admin có thể chỉnh tác giả trong Quản lý sách.
- **Kết nối:** React (`localhost:5173`) → REST API Express (`localhost:3000/api`) → Prisma → MySQL (`bookstore`). **Frontend không kết nối MySQL trực tiếp.**
- Giỏ hàng và trạng thái đăng nhập được lưu theo phiên tab trong `sessionStorage`; sách, tài khoản, đơn hàng, lịch sử trạng thái và tin nhắn liên hệ được lưu trên MySQL thông qua Backend.

## 2. Yêu cầu môi trường

- Windows hoặc Linux, Node.js 22.12+ trên nhánh 22 hoặc Node.js 24, npm và MySQL 8.
- Chuẩn bị database `bookstore` và tài khoản MySQL có quyền trên database đó.
- Tạo `Backend/.env` từ `Backend/.env.example` và điền `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`. Giữ file `.env` và thông tin xác thực ngoài Git.
- Dùng URL dạng `mysql://<USER>:<MAT_KHAU_MYSQL>@localhost:3306/bookstore`. Mã hóa URL cho ký tự đặc biệt trong tên người dùng và mật khẩu. Dùng tài khoản MySQL có quyền trên database đã chọn.
- Tạo `JWT_SECRET` riêng cho mỗi môi trường bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Backend từ chối khởi động nếu khóa thiếu, ngắn hơn 32 byte hoặc là giá trị mẫu. Đổi khóa sẽ khiến người dùng phải đăng nhập lại.
- Frontend mặc định gọi `/api` cùng origin. Vite chuyển tiếp `/api` và `/uploads` tới Backend cục bộ. Nếu `Frontend/.env` từ bản cũ có URL API tuyệt đối, đặt `VITE_API_URL=/api` để dùng proxy trên cả hai địa chỉ local.
- Với client gọi thẳng Express từ trình duyệt cục bộ, đặt `CLIENT_URL=http://localhost:5173,http://127.0.0.1:5173` trong `Backend/.env`.

### Kiến trúc và cấu trúc thư mục

React và TypeScript chạy trên trình duyệt. Express xử lý định tuyến, xác thực và kiểm tra dữ liệu. Prisma truy cập MySQL 8. Trong Compose, Nginx phục vụ bản build Vite và chuyển tiếp API cùng ảnh đến Express.

| Đường dẫn | Nội dung |
| --- | --- |
| `Frontend/src` | Trang, component, session, giỏ hàng và API client |
| `Backend/src` | Routes, controllers, services, middleware và seed |
| `Backend/prisma` | Schema, migration có phiên bản và SQL lịch sử |
| `Backend/scripts` | Cấp quyền Admin và xác minh checkpoint |
| `Backend/tests`, `Frontend/tests` | Tích hợp MySQL và Chrome |
| `Backend/upload`, `docker` | Ảnh bìa và cấu hình container |

| Biến cấu hình | Mục đích |
| --- | --- |
| `DATABASE_URL`, `JWT_SECRET`, `PORT` | Kết nối MySQL, ký JWT và cổng Express |
| `CLIENT_URL`, `TRUSTED_PROXY_CIDRS` | Origin được phép và CIDR proxy tin cậy |
| `UPLOAD_DIRECTORY` | Thư mục ảnh mà tiến trình Backend có quyền ghi |
| `RATE_LIMIT_*`, `JWT_*_TTL_SECONDS` | Quota theo IP và thời hạn phiên |
| `VITE_API_URL`, `BOOKSTORE_DEV_BACKEND` | API URL lúc build và đích proxy khi phát triển |
| `BOOKSTORE_*` trong Compose | Cổng loopback, mật khẩu volume MySQL và khóa ký JWT |

## 3. Cài đặt và chạy

### Bước 1 — Backend (terminal PowerShell thứ nhất)

```powershell
cd Backend
npm ci
npm run prisma:generate
npm run db:deploy
npm run seed
npm run dev
```

Các bước trên dành cho database rỗng. Với database đã có dữ liệu, làm theo [quy trình xác minh checkpoint và nâng cấp](#nâng-cấp-bookstore-hiện-có).

Chạy `npm run build` để sinh Prisma Client và biên dịch TypeScript, sau đó dùng `npm start` để chạy bản build.

- `GET /api/health` kiểm tra tiến trình HTTP và trả `200` khi tiến trình đang chạy.
- `GET /api/ready` truy vấn bảng phiên và cột tổng tiền chính xác qua Prisma. Endpoint trả `200` khi truy vấn thành công hoặc `503` khi MySQL chưa sẵn sàng hoặc thiếu migration cần thiết.

### Bước 2 — Frontend (terminal PowerShell thứ hai)

```powershell
cd Frontend
npm ci
npm run dev
```

Truy cập `http://localhost:5173` hoặc `http://127.0.0.1:5173`. Vite báo lỗi nếu cổng 5173 đã được dùng. Nếu làm việc từ thư mục gốc của dự án, các lệnh `cd Backend` và `cd Frontend` được chạy trong **hai terminal độc lập**.

Sau khi đã cài dependency, cấu hình môi trường và đồng bộ schema, mỗi lần chạy chỉ cần khởi động dịch vụ MySQL và chạy `npm run dev` trong từng thư mục. Khi chạy `npm run build` cho Backend trên Windows, dừng Backend đang chạy trước để Prisma có thể thay thế thư viện truy vấn mà tiến trình đang giữ.

### Lỗi MySQL P1000

Nếu báo `P1000 Authentication failed`, kiểm tra mật khẩu/tên người dùng trong `Backend/.env`, cổng `3306`, dịch vụ MySQL đang chạy và quyền truy cập vào `bookstore`. Nếu Windows không nhận lệnh `mysql`, có thể chạy client bằng đường dẫn MySQL Server cài sẵn hoặc dùng MySQL Workbench. Đừng đăng công khai nội dung `.env`.

## 4. Tài khoản và phân quyền

### Tạo Admin bằng biến môi trường

Điền `ADMIN_EMAIL`, `ADMIN_NAME` và `ADMIN_PASSWORD` trong môi trường chạy lệnh hoặc trong `Backend/.env`. Dùng mật khẩu riêng có ít nhất 16 ký tự, tối đa 72 byte UTF-8, có chữ và số. Khi schema đã sẵn sàng, chạy:

```powershell
cd Backend
npm run prisma:generate
npm run admin:create
```

Lệnh tạo Admin với email mới. Nếu email đã tồn tại, lệnh dừng và yêu cầu chọn email khác. Xóa `ADMIN_PASSWORD` khỏi môi trường chạy lệnh sau khi tạo, rồi đăng nhập tại `http://localhost:5173/login`.

### Tạo Admin demo trong môi trường phát triển

`npm run seed` chỉ khởi tạo dữ liệu danh mục, sách và giỏ hàng. Để tạo Admin demo, đặt `NODE_ENV=development`, `ENABLE_DEMO_ACCOUNTS=true` và một `DEMO_ADMIN_PASSWORD` đáp ứng yêu cầu mật khẩu ở trên. Sau đó chạy:

```powershell
cd Backend
npm run prisma:generate
npm run admin:default
```

Đăng nhập bằng `admin@example.com` và mật khẩu đã đặt. Lệnh dừng nếu email demo đã tồn tại. Để tạo Customer demo, dùng trang đăng ký. Nếu database từng chạy seed cũ, hãy rà soát các tài khoản demo đã tạo và đổi mật khẩu cũ trước khi triển khai công khai.

### Quên mật khẩu

Liên kết **Quên mật khẩu?** trên trang đăng nhập gửi email qua [Resend](https://resend.com/docs/api-reference/emails/send-email). Đặt trong `Backend/.env`:

- `RESEND_API_KEY` nhận khóa API gửi email của Resend.
- `PASSWORD_RESET_FROM` nhận địa chỉ gửi đã xác minh trên Resend.
- `PASSWORD_RESET_SITE_URL` nhận origin của website, ví dụ `http://localhost:5173` khi phát triển hoặc origin HTTPS khi triển khai.
- `PASSWORD_RESET_ADMIN_EMAILS` có thể chứa danh sách email Admin đã xác minh quyền kiểm soát, phân cách bằng dấu phẩy. Admin ngoài danh sách cần nhờ người vận hành khôi phục quyền truy cập.

Khởi động lại Backend sau khi cấu hình. Liên kết hết hạn sau 15 phút và mất hiệu lực sau khi đổi mật khẩu. Đặt lại thành công sẽ kết thúc các phiên đăng nhập của tài khoản đó.

### Hai tab, hai tài khoản

Mỗi lần đăng nhập tạo một phiên độc lập trong MySQL. JWT của tab được lưu trong `sessionStorage`. `Ctrl+T` mở một tab mới để đăng nhập phiên riêng. **Duplicate Tab** có thể sao chép cùng token, nên hai tab sao chép có thể dùng chung phiên. Đăng xuất thu hồi phiên đã gửi lên API. Giỏ đã đăng nhập nằm trong MySQL theo tài khoản. Giỏ khách của từng tab nằm trong `sessionStorage`.

### Chính sách bảo mật Giai đoạn 4

- Backend kiểm tra chữ ký, issuer, audience, hạn JWT, phiên và quyền hiện tại trong MySQL ở mỗi API được bảo vệ. TTL mặc định là 24 giờ cho Customer và 1 giờ cho Admin. Có thể chỉnh `JWT_CUSTOMER_TTL_SECONDS` và `JWT_ADMIN_TTL_SECONDS`. Phiên Customer cũ cần đăng nhập lại để nhận quyền Admin mới. Hạ quyền có hiệu lực với yêu cầu tiếp theo.
- `POST /api/auth/logout` thu hồi phiên gọi. `PUT /api/auth/password` yêu cầu mật khẩu hiện tại và thu hồi tất cả phiên của tài khoản khi đổi thành công. Admin khóa hoặc mở khóa bằng `PATCH /api/auth/accounts/:id/lock` với `{ "locked": true }` hoặc `false`. Khóa tài khoản thu hồi tất cả phiên và mở khóa cho phép đăng nhập mới.
- Tạo tài khoản và đổi mật khẩu yêu cầu tối thiểu 15 điểm mã Unicode, tối đa 72 byte UTF-8. Đăng nhập vẫn chấp nhận mật khẩu cũ ngắn hơn. Nếu tài khoản cũ từng dùng mật khẩu trên 72 byte, cần đặt lại mật khẩu bằng quy trình quản trị. Các lệnh tạo Admin giữ chính sách riêng trong mục trên.
- API giữ Bearer token theo tab để bảo toàn phiên độc lập giữa các tài khoản. Hồ sơ lưu trong tab chỉ gồm ID, tên, email và vai trò. Production build phát hành CSP chỉ cho phép script cùng origin. Token vẫn có thể được đọc bởi JavaScript chạy trong origin của ứng dụng.
- Mặc định mỗi IP có 10 lần đăng nhập, 5 lần đăng ký và 5 lần liên hệ trong 15 phút, với quota riêng từng route. Cấu hình bằng `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_LOGIN`, `RATE_LIMIT_REGISTER` và `RATE_LIMIT_CONTACT`. Vượt quota trả `429` và `Retry-After`. Quota hiện lưu theo tiến trình. Nếu chạy nhiều replica, dùng quota chung tại gateway hoặc store dùng chung để có giới hạn toàn cụm.
- Mặc định Backend chỉ dùng IP kết nối TCP. Chỉ đặt `TRUSTED_PROXY_CIDRS` khi Backend nằm sau proxy được kiểm soát. Liệt kê đúng IP/CIDR của proxy, chặn truy cập trực tiếp và bảo đảm proxy xử lý các header chuyển tiếp phù hợp.
- Ảnh upload yêu cầu quyền Admin. Backend xác minh JPEG, PNG, WebP hoặc GIF một khung hình, giới hạn 5 MiB, tối đa 4.096 px mỗi chiều và 12 triệu pixel. Ảnh mới được mã hóa lại thành WebP với tên UUID. Ảnh bìa SVG có sẵn được phục vụ với CSP sandbox. Đặt `UPLOAD_DIRECTORY` nếu cần dùng thư mục ảnh khác đã được quản trị viên chuẩn bị, bao gồm các ảnh cũ cần giữ.
- API trả `success: false`, `code` và `message` cho lỗi nghiệp vụ. Lỗi nội bộ và MySQL không sẵn sàng có thêm `requestId` để tra log. Hai probe Health và Readiness giữ định dạng riêng cho công cụ giám sát.
- Quy trình [nâng cấp schema có dữ liệu](#nâng-cấp-bookstore-hiện-có) bổ sung `users.lockedAt` và `auth_sessions`. Người dùng cần đăng nhập lại nếu token cũ chưa có bản ghi phiên tương ứng.

## 5. Các trang và tính năng khách hàng

| Đường dẫn | Chức năng |
| --- | --- |
| `/` | Trang chủ: banner, sách, danh mục từ API |
| `/books` | Danh sách sách: tìm kiếm/gợi ý, lọc theo tên danh mục, sắp xếp, phân trang |
| `/books/:id` | Chi tiết sách, chọn số lượng, Thêm vào giỏ, Mua ngay, sách liên quan |
| `/categories` | 9 danh mục chung với trang chủ |
| `/register`, `/login` | Đăng ký/đăng nhập thật qua API |
| `/profile` | Chỉnh hồ sơ và khối Đơn mua với ba mục |
| `/cart` | Giỏ hàng có ô nhập số lượng cùng nút +/-; đối chiếu tồn kho |
| `/checkout` | Thanh toán COD, mặc định thông tin người nhận từ tài khoản |
| `/my-orders` | Lịch sử và lọc theo trạng thái |
| `/my-orders/:id` | Chi tiết đơn, timeline, lịch sử trạng thái và hủy đơn khi được phép |
| `/about` | Giới thiệu cửa hàng |
| `/contact` | Biểu mẫu liên hệ lưu MySQL |

### Giỏ hàng, tồn kho và Mua ngay

- Trên chi tiết/thẻ sách có **Thêm vào giỏ** và **Mua ngay**; khi hết hàng hoặc đã đạt số lượng tối đa trong giỏ, không cho thêm vượt kho.
- `/cart`: khách nhập số lượng trực tiếp hoặc bấm +/-; khi nhập xong (Enter/rời ô), FE kiểm tra số nguyên dương và tồn kho từ API; cập nhật tổng tiền. Giỏ cũ vượt tồn kho được đối chiếu lại. Sách hết hàng không thể thanh toán.
- `/checkout`: điều chỉnh số lượng, đối chiếu kho lại trước khi gửi đơn. **Backend** vẫn tính giá từ DB và trừ kho có kiểm tra trong **transaction**; kiểm tra trên FE không thay thế bảo vệ Backend.
- **Mua ngay**: `/checkout?mode=buy-now`, chỉ mua mặt hàng vừa chọn, không làm mất giỏ hàng khác; nếu chưa đăng nhập thì trở lại sau khi login.
- Thông tin nhận hàng (tên, số điện thoại, địa chỉ nếu có) lấy từ hồ sơ qua `GET /api/auth/me`; khách có thể sửa *riêng trên đơn đó* mà không cập nhật ngược hồ sơ.

### Đơn mua và lịch sử trạng thái

- Ba mục trong `/profile`: **Chờ xác nhận** (`PENDING`), **Chờ lấy hàng** (`PROCESSING`), **Chờ giao hàng** (`SHIPPED`); số đếm là dữ liệu đơn thật của tài khoản từ API.
- `/my-orders` còn có bộ lọc Tất cả, Đã giao (`DELIVERED`), Đã hủy (`CANCELLED`), nút Quay lại và thông báo riêng cho danh sách trống ở từng bộ lọc.
- Timeline trạng thái hiển thị các mốc đã biết. Lịch sử được ghi trong `order_status_history` khi tạo/chuyển/hủy đơn. Đơn cũ tạo trước khi thêm bảng có thể **không có đầy đủ lịch sử cũ**.
- Không có GPS shipper hay bản đồ giao hàng thực tế.

### Liên hệ

- `POST /api/contact` nhận họ tên, email, chủ đề, nội dung và lưu `contact_messages` trong MySQL. **Chưa có** gửi email tự động, trang quản trị phản hồi liên hệ, hoặc thông tin liên hệ chính thức đã xác minh.

## 6. Quản trị Admin

| Đường dẫn | Chức năng |
| --- | --- |
| `/admin/dashboard` | Thẻ KPI, đơn gần đây, đơn cần xử lý từ API |
| `/admin/books` | Quản lý sách, ảnh, giá, tồn kho, tác giả |
| `/admin/categories` | Quản lý danh mục, trạng thái danh mục |
| `/admin/orders` | Danh sách/xử lý đơn, xem lịch sử, **Xác nhận tất cả** |

- Trạng thái: `PENDING` → `PROCESSING` → `SHIPPED` → `DELIVERED`; `PENDING` có thể → `CANCELLED` (khách hủy chỉ khi `PENDING`). Không cho chuyển ngược từ trạng thái kết thúc.
- Hủy đơn được hoàn tồn kho một lần trong transaction; hủy lại phải bị từ chối.
- **Xác nhận tất cả:** Nút trên `/admin/orders` hiển thị số đơn `PENDING`, hỏi xác nhận và gọi `PATCH /api/orders/confirm-all` (ADMIN). Chỉ cập nhật các đơn còn `PENDING` → `PROCESSING`, ghi lịch sử trong cùng transaction; không ảnh hưởng đơn `CANCELLED`, `SHIPPED`, `DELIVERED`.
- Dashboard tổng hợp trên toàn database. Danh sách gần đây giới hạn 8 dòng riêng.

## 7. API chính

Các API dùng tiền tố `http://localhost:3000/api` và thường trả `{ "success": true, "message": "...", "data": ... }`; danh sách có thể kèm `pagination`.

| Method | API | Phân quyền / mục đích |
| --- | --- | --- |
| `POST` | `/auth/register`, `/auth/login` | Public |
| `GET`, `PUT` | `/auth/me`, `/auth/profile` | Người dùng đăng nhập |
| `GET` | `/books`, `/books/:id`, `/categories` | Public, chỉ danh mục đang hoạt động |
| `GET` | `/authors`, `/books?author=...` | Public, tra cứu tác giả và sách theo đúng tên tác giả |
| `GET` | `/admin/dashboard`, `/admin/users` | ADMIN, thống kê và danh sách người dùng |
| `PATCH` | `/admin/users/:id/role`, `/auth/accounts/:id/lock` | ADMIN, đổi vai trò hoặc trạng thái khóa |
| `GET` | `/books/admin`, `/books/admin/:id`, `/categories/admin`, `/categories/admin/:id` | ADMIN, gồm danh mục đã tắt |
| `POST`, `PUT`, `DELETE` | `/books`, `/books/:id` | ADMIN |
| `POST`, `PUT`, `DELETE`, `PATCH` | `/categories`, `/categories/:id`, `/categories/:id/status` | ADMIN |
| `POST` | `/orders` | Đăng nhập, COD, mỗi mặt hàng cần `expectedUnitPrice` |
| `GET` | `/orders/my-orders`, `/orders/:id` | Chủ đơn; Admin có thể xem chi tiết theo quyền Backend |
| `PATCH` | `/orders/:id/cancel` | Chủ đơn, chỉ `PENDING` |
| `GET` | `/orders` | ADMIN |
| `PATCH` | `/orders/:id/status` | ADMIN |
| `PATCH` | `/orders/:id/payment` | ADMIN, xác nhận đã thu COD với `{ "confirmed": true }` |
| `PATCH` | `/orders/confirm-all` | ADMIN, xác nhận hàng loạt |
| `POST` | `/contact` | Form liên hệ |

### Cập nhật tồn kho

- `POST /api/books` dùng tồn kho mặc định `0` nếu thiếu `stock`.
- `PUT /api/books/:id` nhận các trường cần sửa. Khi sửa tồn kho, gửi `stock` cùng `stockVersion` từ lần đọc sách gần nhất. API trả `409` nếu phiên bản đã thay đổi. Hãy tải lại tồn kho và xác nhận lại số lượng.
- Migration tồn kho khởi tạo `stockVersion` bằng `0` và giữ nguyên `stock`. Dùng quy trình [nâng cấp schema có dữ liệu](#nâng-cấp-bookstore-hiện-có) nếu database chưa có cột này.

### Xác nhận giá, thử lại và thu COD

- Checkout tải lại đơn giá hiệu lực trước khi gửi đơn. Khi có thay đổi, khách thấy giá cũ và giá mới để xác nhận lại. Backend so sánh `expectedUnitPrice` và tính tổng từ MySQL trong transaction. Khi giá thay đổi lần nữa, API trả `409 PRICE_CHANGED`.
- Checkout lưu yêu cầu chưa rõ kết quả theo tài khoản trong `sessionStorage` của tab. Thử lại sau khi tải lại trang gửi cùng `clientRequestId` và cùng nội dung. Khóa có phạm vi theo người dùng. Đổi nội dung sau khi khóa đã tạo đơn trả `409`. Phần tổng tiền gửi từ client không được dùng.
- Đơn COD khởi tạo ở `PENDING / UNPAID`. Quy trình giao hàng là `PENDING → PROCESSING → SHIPPED → DELIVERED`. Đơn đang `PENDING` có thể chuyển sang `CANCELLED`. `DELIVERED` vẫn là `UNPAID` cho đến khi Admin xác nhận đã thu tiền. Lúc đó Backend ghi `PAID`, thời điểm và ID Admin trong cùng lần cập nhật.
- Migration checkout giữ khóa cũ, dòng hàng và trạng thái thanh toán, bổ sung ba cột nullable và chuyển khóa duy nhất sang `(userId, clientRequestId)`. Triển khai Backend và Frontend cùng đợt theo [quy trình nâng cấp](#nâng-cấp-bookstore-hiện-có).

## 8. Kiểm tra chức năng sau khi chạy

1. **API/Database:** mở `/api/health`; kiểm tra `books`, `categories`, đăng nhập từ dữ liệu MySQL.
2. **Tìm sách:** `/books` tìm kiếm, chọn danh mục, phân trang; thử chi tiết, Thêm vào giỏ, Mua ngay.
3. **Giới hạn kho:** Admin đặt tồn kho một sách là `1`; Customer không thể thêm/tăng lên `2`. Đặt `0` thì nút thêm/mua bị khóa và checkout chặn. Nhập số `0`, `1.5`, số vượt kho vào giỏ phải bị xử lý.
4. **Checkout:** tên/điện thoại tự điền từ hồ sơ; sửa ở checkout không làm thay đổi hồ sơ. Tạo đơn COD và mở `/my-orders`.
5. **Đơn mua:** ba ô trên `/profile` và bộ lọc `/my-orders?status=PENDING` / `PROCESSING` / `SHIPPED`; kiểm tra nút Quay lại, timeline `/my-orders/:id`.
6. **Admin:** ở tab riêng, vào `/admin/orders` xác nhận từng đơn hoặc **Xác nhận tất cả**. Customer tải lại trang và thấy lịch sử/trạng thái mới.
7. **Hủy đơn:** thử hủy đơn `PENDING`, tồn kho trả lại; thử hủy lần hai phải bị từ chối (thường 409).
8. **Liên hệ:** gửi ở `/contact`, xem bảng trong MySQL Workbench:

```sql
USE bookstore;
SELECT id, name, email, subject, createdAt
FROM contact_messages
ORDER BY id DESC LIMIT 10;
```

> Bảng liên hệ chứa dữ liệu cá nhân, chỉ kiểm tra trong môi trường quản trị.

### Kiểm thử tích hợp (CHỈ database thử nghiệm riêng)

Để chạy tích hợp Backend, migration, backup/restore và kiểm thử đồng thời, chạy `npm run build` rồi `npm run test:mysql` trong thư mục `Backend`. Runner tạo instance MySQL 8 riêng trên loopback và cần các công cụ `mysqld`, `mysql`, `mysqladmin` và `mysqldump`. Đặt `MYSQL_BIN_DIR` nếu các công cụ ở thư mục khác. Trên Linux có thể đặt thêm `MYSQL_SERVER_BIN` và `MYSQL_BASE_DIR` nếu binary máy chủ nằm ở vị trí riêng.

Để chạy thêm Chrome với cùng Backend và MySQL thử nghiệm, cài Playwright Core trong thư mục công cụ thử nghiệm và chạy `npm run build` tại Frontend với cấu hình API same-origin mặc định. Trước khi chạy `npm run test:mysql`, đặt `TEST_BROWSER=1`, `TEST_FRONTEND_DIR` bằng đường dẫn tuyệt đối tới `Frontend/dist` và `PLAYWRIGHT_MODULE` bằng đường dẫn tuyệt đối tới module Playwright Core. Đặt `CHROME_PATH` khi cần chọn binary Chrome hoặc Chromium.

Bài test có thể tạo/hủy đơn và thay đổi tồn kho. **Không chạy trên DB `bookstore` đang sử dụng thật hoặc production.** Thiết lập DB test riêng, Customer thử nghiệm và một sách thử nghiệm:

```powershell
cd Backend
$env:TEST_CONFIRM="1"
$env:TEST_EMAIL="customer@example.com"
$env:TEST_PASSWORD="mat_khau_test"
$env:TEST_BOOK_ID="1"
npm run test:integration
```

Theo các hướng dẫn ban đầu, bài test kiểm tra tạo đơn trùng `clientRequestId` không trừ kho hai lần, hủy trả kho và hủy tiếp bị từ chối. Nếu thiếu biến `TEST_*`, test có thể được skip.

## 9. Giới hạn và lưu ý khi bàn giao

- Nghiệm thu end-to-end dùng instance MySQL thử nghiệm riêng. Database BookStore hiện có cần được đối chiếu trên bản backup đã phục hồi trước khi lên lịch migration.
- Không có thanh toán trực tuyến MoMo, VNPay hay chuyển khoản tự động: chỉ COD.
- Không có GPS giao hàng, trang quản trị khách hàng hoàn chỉnh hoặc hệ thống thống kê doanh thu đầy đủ theo thời gian.
- Ảnh bìa và nhiều dữ liệu sách vẫn mang tính minh họa; phải xác minh với nguồn xuất bản trước khi dùng thương mại.
- Khi chỉnh sửa `.env`, bảo mật mật khẩu MySQL và JWT secret. Không dùng tài khoản Admin demo trên Internet.
- Git giữ mã nguồn, lockfile, cấu hình mẫu, migration, test và ảnh bìa. Cài dependency bằng `npm ci`.

## Giỏ hàng lưu MySQL (bản cập nhật mới)

Khi khách **đã đăng nhập**, giỏ hàng được lưu vào hai bảng Prisma có sẵn: `carts` và `cart_items`. Không cần tạo bảng mới. Giỏ của khách **chưa đăng nhập** được lưu tạm trong `sessionStorage` của tab; sau khi đăng nhập, FE gộp các sách này vào giỏ MySQL của tài khoản (giới hạn theo tồn kho). Giỏ của hai tài khoản không bị gộp lẫn, và cùng một tài khoản đăng nhập trên máy khác sẽ lấy giỏ từ MySQL.

### Các endpoint (đều cần `Authorization: Bearer <JWT>`)

| Phương thức | Endpoint | Chức năng / Body |
| --- | --- | --- |
| GET | `/api/cart` | Xem giỏ của người đang đăng nhập |
| POST | `/api/cart/items` | Thêm sách: `{ "bookId": 1, "quantity": 1 }` |
| PATCH | `/api/cart/items/1` | Đặt số lượng chính xác: `{ "quantity": 2 }` |
| DELETE | `/api/cart/items/1` | Xóa sách ID 1 khỏi giỏ |
| DELETE | `/api/cart` | Xóa toàn bộ giỏ (API, nếu cần) |
| POST | `/api/cart/merge` | Gộp giỏ khách sau đăng nhập: `{ "items": [{ "bookId": 1, "quantity": 2 }] }` |

**Đặt hàng** qua `POST /api/orders` vẫn kiểm tra/trừ tồn kho trong transaction và trừ số lượng sách vừa mua khỏi `cart_items` (hoặc xóa dòng khi số lượng về 0) trong cùng transaction. Bước Mua ngay không được xóa hết những sách còn lại trong giỏ. `clearCart()` ở FE sau đặt hàng chỉ tải lại trạng thái giỏ do Backend đã cập nhật.

Xem quy trình migration và triển khai bên dưới khi nâng cấp database có dữ liệu.

**Kiểm tra thủ công** Thử thêm sách ở một trình duyệt rồi tải giỏ ở trình duyệt khác bằng cùng tài khoản. Kiểm tra tài khoản khác chỉ thấy giỏ của mình. Sau khi đặt đơn với một cuốn, giỏ còn các cuốn chưa mua. API trả 409 nếu thêm vượt tồn kho.

Giỏ giữa các tab cùng tài khoản cần được làm mới để thấy thay đổi từ tab khác.

## 10. Migration và triển khai

### Checkout sạch

- Entry point là [Frontend/index.html](Frontend/index.html). Chạy npm từ `Frontend/` và `Backend/`. Mỗi thư mục có lockfile riêng. `npm ci` tái tạo dependency đúng nền tảng. Tạo file cấu hình cục bộ từ hai file `.env.example` khi cần.
- Database mới, rỗng dùng `npm run db:deploy` tại Backend. Chạy `npm run db:status` và `npm run db:verify -- current` để kiểm tra lịch sử và schema. Có thể chạy `npm run seed` cho database mới cần dữ liệu mẫu.
- Chạy `npm run build` ở cả hai thư mục. Backend dùng `npm start`. Frontend phục vụ thư mục `Frontend/dist` với fallback về `index.html` cho route SPA. Giữ `/assets/`, `/api/` và `/uploads/` ngoài fallback.

### Nâng cấp BookStore hiện có

1. Ngừng các tiến trình ghi dữ liệu. Dùng `mysqldump --single-transaction --routines --triggers --result-file=bookstore-before.sql bookstore` với thông tin kết nối bảo mật của môi trường. Sao lưu riêng thư mục ảnh upload. Thử phục hồi backup vào database diễn tập và kiểm tra số bản ghi, hash mật khẩu, tồn kho, giỏ, đơn hàng và lịch sử thanh toán.
2. Nếu đã có lịch sử Prisma, đối chiếu `npm run db:status` với migration trong repo trước khi triển khai. Với database chưa có lịch sử, đặt `DATABASE_URL` tới bản diễn tập trước và xác minh checkpoint đúng với cơ sở dữ liệu.

   | Checkpoint | Migration cuối cùng trong prefix |
   | --- | --- |
   | `baseline` | `20261124000000_baseline` |
   | `inventory` | `20261124000100_stock_version` |
   | `orders` | `20261124000200_order_requests_and_cod` |
   | `sessions` | `20261124000300_auth_sessions` |
   | `current` | `20261124000400_exact_order_amounts` |

3. Chạy `npm run db:verify -- <checkpoint>`. Chỉ sau khi chương trình trả mã `0` mới dùng `npx prisma migrate resolve --applied <migration-id>` lần lượt cho từng migration trong prefix đã xác minh. Mã `2` biểu thị schema khác checkpoint. Kiểm tra phần chênh lệch và dừng nếu chưa xác định được trạng thái thực tế. Các file `Backend/prisma/manual` giữ SQL lịch sử để đối chiếu.
4. Chạy `npm run db:deploy`, `npm run db:status` và `npm run db:verify -- current`. So sánh lại dữ liệu và kiểm tra `/api/health`, `/api/ready`, đăng nhập, đặt hàng và ảnh bìa. Lặp quy trình đã xác minh cho database đích trong thời gian bảo trì được duyệt.
5. Nếu migration thất bại, giữ ứng dụng ở trạng thái bảo trì. MySQL có DDL tự commit, vì vậy cần kiểm tra các thao tác đã chạy và bảng `_prisma_migrations` trước khi sửa tiếp. Ưu tiên thử phục hồi backup vào database riêng, xác minh checksum/dữ liệu/ảnh và chuyển cấu hình ứng dụng sang bản phục hồi đã kiểm tra. Dùng `migrate resolve` cho migration lỗi chỉ sau khi đã xác minh trạng thái thực tế và phương án khôi phục.

Để phục hồi diễn tập, tạo schema rỗng trên instance MySQL riêng, kết nối bằng MySQL CLI và kiểm tra `SELECT DATABASE();` trước khi dùng lệnh `SOURCE` với tệp dump. Dùng dump lưu bằng `--result-file` để tránh thay đổi mã hóa khi chuyển hướng trong PowerShell. Bản dump cần được giữ cùng bản sao ảnh, với quyền truy cập giới hạn. Với mỗi bản phục hồi, so sánh số bản ghi và mẫu dữ liệu rồi mới xác minh checkpoint hoặc lịch sử Prisma.

### Same-origin, CORS và Docker cục bộ

- Production build mặc định sử dụng `/api`. Proxy `/api/` và `/uploads/` tới Backend. Khi tách origin, đặt `VITE_API_URL=https://api.example.test/api` lúc build và đặt `CLIENT_URL` ở Backend thành danh sách origin frontend chính xác, phân cách dấu phẩy. Để trống khi dùng same-origin. Ảnh legacy và upload dùng cùng origin Backend đã cấu hình.
- Nếu dùng proxy tin cậy, proxy phải thay header IP chuyển tiếp và Backend phải giới hạn `TRUSTED_PROXY_CIDRS` đúng proxy. Quota theo tiến trình cần gateway hoặc store chia sẻ khi chạy nhiều replica. Production bundle giữ CSP cho script cùng origin, còn proxy cần phục vụ asset theo kiểu nội dung chính xác.
- [compose.yaml](compose.yaml) chạy MySQL, Backend và Nginx theo cấu hình cục bộ. Cổng HTTP chỉ publish trên loopback, còn MySQL chỉ nằm trong mạng Compose. Volume `mysql_data` lưu dữ liệu và `book_uploads` lưu ảnh. Dùng project name mới cho mỗi diễn tập, và giữ volume khi khởi động lại.
- Đặt `BOOKSTORE_DB_PASSWORD` bằng mật khẩu ngẫu nhiên dạng hex để dùng an toàn trong URL. Đặt mật khẩu root riêng trong `BOOKSTORE_DB_ROOT_PASSWORD` và JWT secret riêng trong `BOOKSTORE_JWT_SECRET`. Dùng một project Compose mới với database rỗng cho các lệnh bên dưới.

  ```sh
  docker compose -p bookstore-local build
  docker compose -p bookstore-local up -d --wait db
  docker compose -p bookstore-local run --rm api npm run db:deploy
  docker compose -p bookstore-local up -d --wait
  ```

  Với database mới, có thể chạy `docker compose -p bookstore-local run --rm api npm run seed` để nạp catalog mẫu. Để tạo Admin, đặt `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` trong shell rồi chạy `docker compose -p bookstore-local run --rm -e ADMIN_EMAIL -e ADMIN_NAME -e ADMIN_PASSWORD api npm run admin:create`.

  Mở `http://127.0.0.1:8080` và kiểm tra `/api/health`, `/api/ready`, tải lại route SPA và ảnh bìa. Backend chạy với quyền người dùng `node` trong container. Với thư mục ảnh gắn từ host, cấp quyền ghi cho tài khoản chạy Backend và giữ thư mục gốc ảnh ngoài vùng ghi do người dùng khác kiểm soát.

### Bản demo Frontend trên GitHub Pages

- Workflow `.github/workflows/deploy-pages-preview.yml` build và publish Frontend khi push nhánh `feat/backend-frontend`. Ứng dụng dùng base path `/webbansach/` và tạo `404.html` để tải lại các route SPA.
- GitHub Pages chỉ phục vụ tệp tĩnh. Dữ liệu cần API, đăng nhập, đơn hàng và trang admin cần Backend cùng database được triển khai riêng; đặt biến repository `VITE_API_URL` để kết nối API công khai.

### Dashboard, tác giả, người dùng và cấu hình nghiệp vụ

- Dashboard tổng hợp tất cả đơn tại MySQL. **Giá trị đã giao** gồm mọi đơn `DELIVERED`. **COD đã thực thu** chỉ gồm đơn COD `PAID` có thời điểm xác nhận thu tiền. Đơn hủy bị loại khỏi doanh thu. Giá trị lịch sử có cờ `PAID` nhưng thiếu xác nhận COD được hiển thị riêng.
- `/authors` nhóm tên tác giả từ sách thuộc danh mục đang mở bán, tìm kiếm theo tên và xem sách theo tác giả. Admin có thể tìm, lọc và phân trang tài khoản, khóa/mở khóa và đổi vai trò. Thay đổi quyền thu hồi phiên của tài khoản đích và luôn giữ tối thiểu một Admin hoạt động.
- Trang Cài đặt lưu trạng thái hiển thị của danh mục vào dữ liệu hiện có. COD được hiển thị như chính sách hiện hành. Cấu hình hạ tầng vẫn quản lý qua biến môi trường.

### Quy tắc tiền VND và vòng đời Prisma

- Báo giá mới giữ tối đa ba chữ số thập phân để tương thích với catalog đã hỗ trợ giá dưới một đồng. Làm tròn đơn giá hiệu lực theo half-up tại mức 0,001 VND, rồi nhân số lượng và cộng bằng số thập phân chính xác. Backend lưu snapshot chính xác của dòng hàng và tổng cho đơn mới. Giới hạn cả đơn giá và tổng mới là 4.000.000.000.000 VND để API số hiện tại vẫn biểu diễn được giá tới 0,001 VND. Giá gốc và giá khuyến mãi cũ được đọc để báo giá theo quy tắc này.
- Migration bổ sung cột tiền chính xác nullable và giữ nguyên số đã lưu của đơn cũ. Báo cáo đọc số lịch sử khi cột chính xác còn trống. Cùng khóa retry của đơn đã ghi vẫn được kiểm tra theo nội dung ban đầu.
- Prisma CLI và Client hiện cùng `6.19.3`. Nhánh 6 đã hết hỗ trợ. Thử chuyển Prisma 7 trên nhánh chuyên biệt với Node 22/24, ESM và generator output rõ ràng, `prisma.config.ts` cho datasource, cùng MariaDB adapter cho MySQL. Kiểm tra pooling, timeout, raw query khóa hàng, Decimal, ánh xạ lỗi, migration trên backup diễn tập, hai nền tảng và toàn bộ hồi quy trước khi thay cả hai package. [Vòng đời Prisma](https://www.prisma.io/docs/orm/release-status) · [Hướng dẫn Prisma 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)

### Điều kiện bàn giao

- Bản kê tính năng, ma trận route/API, kết quả kiểm thử và quyết định theo môi trường ở [FINAL_AUDIT_REPORT.md](FINAL_AUDIT_REPORT.md).
- Phiên JWT và yêu cầu checkout đang chờ nằm trong `sessionStorage`. Đăng nhập và khôi phục checkout theo từng tab. Duy trì CSP, HTTPS và kiểm tra nguồn nội dung script tại môi trường triển khai.
- Với nhiều replica, cần quota dùng chung ở gateway hoặc kho chia sẻ và cấu hình chính xác proxy tin cậy. Khi khôi phục ảnh hoặc triển khai nhiều replica, mọi tiến trình cần đọc cùng bộ ảnh đã triển khai.
