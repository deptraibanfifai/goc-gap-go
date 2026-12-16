export function callOriginIssue(location, secure = false) {
  if (secure) return '';
  return `Địa chỉ ${location.origin} chưa cho phép camera/mic. Trên mỗi máy hãy chạy frontend và mở http://localhost:5174, hoặc dùng tên miền HTTPS hợp lệ.`;
}
export function googleOriginIssue(location) {
  const host = location.hostname.toLowerCase();
  const local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  if (local && ['http:', 'https:'].includes(location.protocol)) return '';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':'))
    return 'Google không chấp nhận IP LAN làm JavaScript origin. Hãy mở localhost:5174 trên từng máy, hoặc dùng tên miền HTTPS đã đăng ký trong Google Cloud.';
  if (location.protocol !== 'https:') return 'Đăng nhập Google ngoài localhost cần tên miền HTTPS đã được đăng ký trong Google Cloud.';
  return '';
}
export function validGoogleClientId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(value.trim());
}
