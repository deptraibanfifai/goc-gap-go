-- Chỉ sửa tài khoản mẫu còn mang hash bị ghi sai trong init.sql phiên bản đầu.
-- Không ảnh hưởng tài khoản đã đổi mật khẩu hoặc tài khoản khác.
UPDATE goc_gap_go_db.users
SET password = '$2a$10$wnVgTavsI4xKgsr.hrCkF.skoELK8npYTbWhJATpTksHve65OYHj2'
WHERE username IN ('admin', 'sinhvien1', 'sinhvien2')
  AND password = '$2a$10$eACCYoNOHEqgkml8rk3Cvu.n/9r2R3B8ZgKkVzQx30j7u60mU7jZ2';
