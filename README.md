# Góc Gặp Gỡ

Dự án đồ án cơ sở: mạng xã hội gặp gỡ, kết bạn và trò chuyện. Phần chat của Smart Messenger được tích hợp trong dự án mới; repository Smart Messenger dùng cho học phần cũ vẫn độc lập.

## Chức năng hiện có

- Đăng nhập/đăng ký, xác minh email, tài khoản admin quản lý riêng.
- Bảng tin: đăng caption kèm ảnh PNG, JPG (JPEG) hoặc WebP (tải lên hoặc chụp trực tiếp bằng camera), hay video MP4/WebM từ máy (tối đa 20 MB), thích hoặc chọn 7 cảm xúc, bình luận, sửa và xóa bài của mình.
- Bạn bè: lời mời, gợi ý hồ sơ công khai, chặn; chỉ hai người đã kết bạn mới nhắn tin riêng.
- Messenger: đăng tin ảnh kèm caption cho bạn bè (tối đa 10 ảnh, PNG/JPG/WebP, 8 MB mỗi ảnh); ảnh riêng tư chỉ bạn và bạn bè đã kết bạn xem được, tin tự hết hạn sau 24 giờ.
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

Ảnh/video bảng tin vẫn được phục vụ công khai qua URL; ai có URL đều có thể xem. Ảnh Stories không dùng endpoint công khai này: API yêu cầu đăng nhập và kiểm tra còn hạn cùng quan hệ bạn bè trước khi trả ảnh.


## Chạy trên Linux (môi trường đã chuẩn bị)

Java 17 và Maven được cài riêng tại `~/.local/share/goc-gap-go-tools`.
MySQL 8.4 chạy trong container `goc-gap-go-mysql`, cổng `127.0.0.1:3306`,
dữ liệu nằm trong Docker volume `goc-gap-go-mysql-data`. Đây là database mới
được khởi tạo từ `database/init.sql`, không phải dữ liệu từ Windows.
Windows cài song song sẽ không chạy MySQL khi đang khởi động Linux.

### Điền cấu hình

Mở `backend/application-local.properties` (đã được Git bỏ qua, chỉ chủ tài khoản đọc/ghi).
Địa chỉ, tên người dùng và mật khẩu database Linux đã điền sẵn.
Mẫu không chứa bí mật nằm ở `backend/application-local.properties.example`.
Điền giá trị sau dấu `=`, không thêm dấu nháy:

| Trường | Cần điền |
| --- | --- |
| `app.jwt.secret` | Bắt buộc. Chạy `openssl rand -base64 32`, tự dán kết quả vào đây. Đây là khóa do bạn tự tạo, không cần đăng ký dịch vụ. |
| `app.google.client-id` | Tùy chọn, Web OAuth Client ID từ Google Cloud Console → APIs & Services → Credentials. Giống `VITE_GOOGLE_CLIENT_ID` trong `frontend/.env`; origin là `http://localhost:5174`. |
| `app.groq.api-key` | Tùy chọn, API key từ https://console.groq.com/keys để dùng AI. |
| `spring.mail.host`, `spring.mail.port` | Máy chủ SMTP và cổng do dịch vụ email cung cấp; cấu hình hiện tại dùng STARTTLS. |
| `spring.mail.username`, `spring.mail.password` | Tài khoản SMTP và mật khẩu ứng dụng/SMTP. |
| `app.mail.from` | Địa chỉ người gửi được dịch vụ SMTP cho phép. |

SMTP cần cho gửi mã đăng ký và đặt lại mật khẩu qua email.
Mật khẩu quản trị MySQL nằm trong `backend/.env.mysql` (được Git bỏ qua).
Không chia sẻ hai file chứa mật khẩu này.

### Khởi động

Từ thư mục gốc dự án, sau khi điền JWT:

```bash
docker start goc-gap-go-mysql
source "$HOME/.local/share/goc-gap-go-tools/env.sh"
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=local
```

Terminal thứ hai:

```bash
cd frontend
npm run dev
```

Mở http://localhost:5174; backend ở http://localhost:8081.
Chạy kiểm thử backend bằng `mvn test` sau khi nạp `env.sh`.
Để dừng MySQL: `docker stop goc-gap-go-mysql`; dữ liệu vẫn còn trong volume.

### Dữ liệu cũ trên Windows

Nếu cần tài khoản/tin nhắn cũ, khởi động Windows và xuất database `goc_gap_go_db`
thành file SQL bằng MySQL Workbench (Server → Data Export) hoặc `mysqldump`.
Sao chép cả thư mục `backend/uploads` nếu muốn giữ ảnh/video.
Sau đó quay lại Linux để thực hiện nhập dữ liệu có sao lưu; không chạy lại
`database/init.sql` lên database đã có dữ liệu. Không chép trực tiếp thư mục dữ liệu MySQL giữa hai hệ điều hành.


## Docker Compose — chạy toàn bộ tại cổng 8086

Trên máy Linux đã chuẩn bị, từ thư mục gốc dự án:

```bash
docker compose up -d --build
```

Mở **http://localhost:8086**. Compose chạy frontend `web` (Nginx + React),
`backend` (Java), `db` (MySQL), proxy Ollama và `cloudflared`. API và WebSocket
đi qua cùng cổng 8086; không cần chạy riêng Vite/Maven. Backend và database
chỉ mở trong mạng Docker.

`cloudflared` tạo Quick Tunnel với URL công khai tạm thời; xem URL bằng
`docker compose logs cloudflared`. Bất kỳ ai có URL đều có thể truy cập ứng dụng;
không dùng Quick Tunnel cho dữ liệu nhạy cảm. Dừng dịch vụ này bằng
`docker compose stop cloudflared`.

- Cấu hình/key: `backend/application-local.properties`. Điền `app.jwt.secret`
  bằng kết quả `openssl rand -base64 32` trước khi đăng nhập.
- Mật khẩu database: `backend/.env.mysql`; mật khẩu ứng dụng phải khớp
  `spring.datasource.password` trong file cấu hình backend. Chỉnh biến mật khẩu
  không tự đổi mật khẩu của database đã khởi tạo.
- Google: điền `app.google.client-id` ở backend; frontend Docker đọc Client ID
  qua API, không đóng gói `.env` vào image. Thêm `http://localhost:8086` vào
  Authorized JavaScript origins của Google OAuth Client.
- Sau khi sửa key: `docker compose restart backend`.
- Xem trạng thái: `docker compose ps`; xem log: `docker compose logs -f backend`.
- Dừng cả bộ: `docker compose down`. Chạy lại: `docker compose up -d`.

Compose dùng lại volume ngoài `goc-gap-go-mysql-data` đã tạo trên máy này;
`docker compose down -v` cũng không xóa volume ngoài này. Ảnh/video dùng lại
`backend/uploads`. Container MySQL chạy riêng trước đây (`goc-gap-go-mysql`)
đã dừng; không khởi động nó cùng lúc với dịch vụ `db` vì dùng chung volume.
Nếu chuyển cấu hình sang máy mới, sao chép hai file cấu hình riêng, thư mục uploads,
tạo volume bằng `docker volume create goc-gap-go-mysql-data` rồi khôi phục bản sao
lưu database. Khi volume trống, `database/init.sql` tự tạo dữ liệu mẫu một lần.

File `goc_gap_go_erd.sql` được cung cấp chỉ xuất cấu trúc bảng ("Data exporting
was unselected"), không có tài khoản/tin nhắn cũ nên không dùng làm bản sao dữ liệu.

Nếu database đã được khởi tạo từ bản `init.sql` cũ và tên demo hiển thị
`Nguyá»…n` hoặc `Tráº§n`, sao lưu rồi áp dụng
`database/migrations/20261203_fix_seed_encoding.sql`. Bản sửa chỉ khôi phục
hai tên và hai tin nhắn mẫu bị nhập sai mã hóa; giữ nguyên nội dung tự chỉnh sửa.
Không chạy lại toàn bộ `init.sql` trên database đang dùng.
Kiểm thử SQL trên database tạm (cần dịch vụ `db` đang chạy):
`PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s database/tests -v`.

## AI local: Ollama (Linux)

Backend mặc định dùng `ollama`, model `qwen3:1.7b`; không cần Groq API key.
Các endpoint `/api/ai/chat`, `/api/ai/summary`, `/api/ai/post-draft` và luồng
`@AI` giữ nguyên. Model được Ollama quản lý ngoài repo, không chép model vào Git.

Chạy trực tiếp backend trên host:

```bash
ollama list
curl http://127.0.0.1:11434/api/tags
source "$HOME/.local/share/goc-gap-go-tools/env.sh"
cd backend
AI_PROVIDER=ollama AI_MODEL=qwen3:1.7b \
AI_API_URL=http://127.0.0.1:11434/v1/chat/completions \
mvn spring-boot:run -Dspring-boot.run.profiles=local
```

Cách này cần MySQL truy cập được theo `application-local.properties`.
Để chạy toàn dự án bằng Docker trên Linux (Ollama vẫn chạy trên host):

```bash
docker compose up -d --build
```

Mở http://localhost:8086. Compose thêm `ollama-proxy` dùng mạng host: Nginx
chuyển tiếp từ **172.17.0.1:11435** (Docker bridge) sang **127.0.0.1:11434**.
Backend dùng `host.docker.internal:11435`, ánh xạ `host-gateway`; không dùng
loopback container để gọi host. Cầu nối không mở trên IP Wi-Fi/LAN.
Nếu Docker bridge trên VPS có địa chỉ khác, sửa `listen` trong
`docker/ollama-proxy.conf` cho khớp host-gateway. Không cần cầu nối nếu Ollama
đã có địa chỉ mạng riêng mà backend truy cập được; khi đó đặt `AI_API_URL`
về địa chỉ ấy. Không công khai cổng Ollama ra Internet.

Các biến cấu hình chung (export trong terminal hoặc đặt trong `.env` ở gốc
repo cho Compose):

| Biến | Mặc định |
| --- | --- |
| `AI_PROVIDER` | `ollama` (hoặc `groq`) |
| `AI_API_URL` | Host: `http://127.0.0.1:11434/v1/chat/completions`; Compose: `http://host.docker.internal:11435/v1/chat/completions` |
| `AI_MODEL` | `qwen3:1.7b` |
| `AI_API_KEY` | Trống với Ollama; bắt buộc với Groq |
| `AI_CONNECT_TIMEOUT_MS` | `10000` |
| `AI_READ_TIMEOUT_MS` | `120000` (lần nạp model đầu có thể chậm) |

Đổi biến môi trường Compose bằng `docker compose up -d --force-recreate backend`,
chờ backend healthy rồi chạy `docker compose restart web` để Nginx nhận IP container mới.
Để trở lại Groq, đặt cả bốn biến `AI_PROVIDER=groq`,
`AI_API_URL=https://api.groq.com/openai/v1/chat/completions`,
`AI_MODEL=openai/gpt-oss-120b` và `AI_API_KEY`.
Cấu hình `app.groq.api-key` cũ vẫn được hỗ trợ khi chạy trực tiếp; Compose dùng
`AI_API_KEY`. Các thuộc tính URL/model/timeout cũ `app.groq.*` đã chuyển sang `app.ai.*`.

Lỗi không kết nối: kiểm tra Ollama đang chạy và URL từ container.
Lỗi model chưa có: `ollama pull qwen3:1.7b`. Phản hồi rỗng được trả thành lỗi
rõ ràng, không hiển thị phần reasoning của model như câu trả lời.
Nginx chờ API tối đa 300 giây; nếu tăng timeout backend hơn mức này, tăng
`proxy_read_timeout` tại `frontend/nginx.conf` rồi build lại web.

Kiểm thử backend: `mvn -f backend/pom.xml test` (sau khi nạp `env.sh`).

## Deploy frontend lên Vercel

Trong Vercel → Project → Settings → Environment Variables, thêm `VITE_API_BASE_URL`
cho Production (và Preview nếu dùng), giá trị là **origin HTTPS công khai của backend**,
ví dụ `https://api.example.com` (không thêm `/api` hoặc dấu `/` cuối). Vite dev proxy
chỉ hoạt động khi chạy local; thiếu biến này trong production thì request `/api` sẽ đi
tới chính domain frontend Vercel. Redeploy frontend sau khi thêm/cập nhật biến.

Backend phải được deploy và truy cập công khai qua HTTPS trước. Trên môi trường backend,
đặt `APP_CORS_ALLOWED_ORIGINS` thành origin frontend Vercel chính xác, ví dụ
`https://your-project.vercel.app`; thêm các origin khác bằng dấu phẩy. Biến này áp dụng
cả REST API và WebSocket. Không đặt mật khẩu, JWT secret hay API key vào biến `VITE_`;
mọi biến `VITE_` đều được đưa vào bundle trình duyệt.
