# Góc Gặp Gỡ

Dự án đồ án cơ sở: mạng xã hội gặp gỡ, kết bạn và trò chuyện. Phần chat của Smart Messenger được tích hợp trong dự án mới; repository Smart Messenger dùng cho học phần cũ vẫn độc lập.

## Chức năng hiện có

- Đăng nhập/đăng ký, xác minh email, tài khoản admin quản lý riêng.
- Bảng tin: đăng văn bản hoặc một ảnh PNG/JPEG hay video MP4/WebM từ máy (tối đa 20 MB), thích hoặc chọn 7 cảm xúc, bình luận, sửa và xóa bài của mình.
- Bạn bè: lời mời, gợi ý hồ sơ công khai, chặn; chỉ hai người đã kết bạn mới nhắn tin riêng.
- Trang cá nhân: ảnh đại diện tải từ máy, giới thiệu, sở thích, website có thể bấm, trạng thái 24 giờ và các bài đã đăng.
- Menu avatar: trang cá nhân, giao diện sáng/tối, đăng xuất. Biểu tượng Messenger dẫn vào chat tích hợp.

## Chạy trên Windows

Yêu cầu JDK 17, Maven, Node.js, MySQL 8. Trong MySQL tạo **database mới** `goc_gap_go_db` bằng cách chạy `database/init.sql` một lần trên database trống. Không chạy script này vào `smart_messenger_db` của học phần cũ.

Trong PowerShell, đặt các biến môi trường cho phiên chạy backend (thay giá trị của bạn, không commit chúng):

```powershell
$env:DB_PASSWORD = Read-Host 'MySQL password'
$env:JWT_SECRET = Read-Host 'JWT secret Base64'
# Tùy chọn: $env:GROQ_API_KEY = Read-Host 'Groq API key'
cd backend
mvn test
mvn spring-boot:run
```

Trong terminal khác:

```powershell
cd frontend
npm ci
npm run dev
```

Mở <http://localhost:5174>. Backend ở `localhost:8081`. Các tệp bài viết và avatar nằm trong `backend/uploads`, không được lưu trong Git. Để sử dụng cùng ảnh trên máy khác, sao chép thư mục đó cùng với dữ liệu MySQL.

Nếu đã nạp `database/init.sql` từ bản phát hành đầu và ba tài khoản demo báo `Bad credentials`, chạy đúng một lần `database/migrations/20261031_fix_demo_password.sql` trong MySQL. Script chỉ sửa hash mẫu bị lỗi; mật khẩu demo sau khi sửa là `password123`.

Đăng nhập Google cần cùng một Web OAuth Client ID ở `GOOGLE_CLIENT_ID` trong môi trường backend và `VITE_GOOGLE_CLIENT_ID` trong file `frontend/.env`. Thêm `http://localhost:5174` vào Authorized JavaScript origins trong Google Cloud Console, rồi khởi động lại Vite. Thông báo `401 invalid_client / The OAuth client was not found` từ Google nghĩa là Client ID không tồn tại hoặc không đúng loại, cần tạo hoặc chép lại Web application Client ID.

## Dữ liệu và tích hợp

Dự án mới dùng `goc_gap_go_db` và cổng riêng, vì vậy việc thử nghiệm không thay đổi dữ liệu hoặc quy trình chạy của Smart Messenger cũ. Nếu cần mang tài khoản và tin nhắn cũ sang, hãy sao lưu và lập kế hoạch chuyển dữ liệu riêng; mã nguồn không tự di chuyển dữ liệu.

Khi thay đổi schema trên database dự án mới đã có dữ liệu, sao lưu trước; với `spring.jpa.hibernate.ddl-auto=update` các cột mới được tạo lúc chạy backend. Nếu tắt `update`, dùng migration tương ứng trong `database/migrations/` đúng một lần. Không chạy lại toàn bộ `init.sql` trên dữ liệu đang dùng.

API ảnh/video trả nội dung qua URL không yêu cầu token để thẻ `<img>`/`<video>` tải được; URL là UUID khó đoán nhưng ai có URL có thể xem. Không dùng cách này cho bài viết riêng tư trước khi bổ sung endpoint kiểm tra quyền xem.
