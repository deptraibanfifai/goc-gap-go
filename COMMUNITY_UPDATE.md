# Cập nhật Góc Gặp Gỡ

## Chạy phần mới

- Khởi động lại backend và frontend sau khi áp dụng patch.
- Cần `GROQ_API_KEY` cho nút **Tạo bản nháp**. Người dùng nhập chủ đề, AI tạo 50–60 từ, sau đó người dùng có thể sửa và tự nhấn **Đăng bài**.
- Quên mật khẩu cần email đã lưu trong tài khoản và cấu hình SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM`). Mã có hiệu lực 10 phút, giới hạn 5 lần thử và chỉ gửi lại sau 1 phút. Tài khoản demo chưa có email không thể dùng luồng này.
- `spring.jpa.hibernate.ddl-auto=update` sẽ tự thêm cột `conversations.wallpaper_url` và bảng `password_resets` khi backend chạy. Nếu bạn **tắt** cập nhật schema tự động, hãy sao lưu DB rồi chạy **một lần** `database/migrations/20261031_wallpaper_password_reset.sql`. Không chạy cả hai cách.
- Ảnh nền cũ lưu riêng trong trình duyệt không tự chuyển sang server. Hãy chọn lại ảnh nền PNG/JPEG trong từng cuộc trò chuyện; thành viên cùng phòng sẽ nhìn thấy sau khi backend và frontend cập nhật.

## Bảng tin

Ai đăng bài công khai trong cộng đồng, kể cả admin, đều có thể xuất hiện với người chưa kết bạn. Chỉ hai tài khoản đã kết bạn mới nhắn tin riêng. Bảng tin lấy 100 bài gần đây và xếp điểm theo thời gian (tối đa 40), tối đa ba sở thích khớp nội dung (mỗi khớp 7), lượt thích/bình luận (tối đa 12), và bài admin (+8). Những trang sau 100 bài vẫn lấy theo thời gian. Bài của tài khoản bị khóa hoặc bị người xem chặn được lọc ra.

Đây là một bộ xếp hạng quy tắc cho cộng đồng ít dữ liệu; không cần huấn luyện mô hình. Sở thích chỉ dùng trong phiên tính điểm, không công khai theo lượt xem. Khi cộng đồng lớn hơn, nên gom sẵn số tương tác và phân trang bằng cursor để tránh đọc nhiều truy vấn và bài bị đổi trang khi có bài mới.
