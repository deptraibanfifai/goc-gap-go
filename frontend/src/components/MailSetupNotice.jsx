import React, { useEffect, useState } from 'react';
import api from '../services/api';
export default function MailSetupNotice() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    let active = true;
    api.get('/auth/mail/config', { timeout: 8000 }).then(({ data }) => { if (active) setConfig(data); }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!config) return null;
  if (config.consoleMode) return <p className="mail-setup-notice" role="status">Chế độ thử trên máy local: mã xác minh nằm trong terminal backend ở dòng <strong>[LOCAL DEV MAIL]</strong>, không gửi vào hộp thư thật.</p>;
  if (!config.smtpConfigured) return <p className="mail-setup-notice" role="status">Backend chưa cấu hình gửi email. Đăng ký bằng email cần SMTP; đăng nhập Google là luồng riêng và không dùng SMTP. Có thể dùng chế độ dev theo hướng dẫn trong bản cập nhật để thử đăng ký.</p>;
  return null;
}
