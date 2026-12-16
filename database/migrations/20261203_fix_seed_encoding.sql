-- Repair only the original demo strings imported as latin1 instead of UTF-8.
-- Back up the database first. Safe to rerun; custom/valid text is preserved.
SET NAMES utf8mb4;
USE goc_gap_go_db;

START TRANSACTION;

UPDATE users SET full_name = 'Nguyễn Văn A (Dev 1)'
WHERE username = 'sinhvien1'
  AND CAST(full_name AS BINARY) = CAST(CONVERT(CONVERT(CAST('Nguyễn Văn A (Dev 1)' AS BINARY) USING latin1) USING utf8mb4) AS BINARY);

UPDATE users SET full_name = 'Trần Thị B (Dev 2)'
WHERE username = 'sinhvien2'
  AND CAST(full_name AS BINARY) = CAST(CONVERT(CONVERT(CAST('Trần Thị B (Dev 2)' AS BINARY) USING latin1) USING utf8mb4) AS BINARY);

UPDATE messages SET content = 'Chào bạn! Hệ thống Smart Messenger đã kết nối thành công.'
WHERE conversation_id = 1 AND sender_id = 2
  AND CAST(content AS BINARY) = CAST(CONVERT(CONVERT(CAST('Chào bạn! Hệ thống Smart Messenger đã kết nối thành công.' AS BINARY) USING latin1) USING utf8mb4) AS BINARY);

UPDATE messages SET content = 'Tuyệt vời! Chúng ta có thể chat realtime qua WebSocket và gọi AI rồi.'
WHERE conversation_id = 1 AND sender_id = 3
  AND CAST(content AS BINARY) = CAST(CONVERT(CONVERT(CAST('Tuyệt vời! Chúng ta có thể chat realtime qua WebSocket và gọi AI rồi.' AS BINARY) USING latin1) USING utf8mb4) AS BINARY);

COMMIT;
