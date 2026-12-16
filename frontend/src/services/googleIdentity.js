let pending;
export function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    let script = document.querySelector('script[data-google-identity]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true; script.dataset.googleIdentity = 'true';
    }
    const finish = error => {
      clearTimeout(timer);
      script.removeEventListener('load', loaded); script.removeEventListener('error', failed);
      if (error) { script.remove(); pending = undefined; reject(error); }
      else resolve(window.google.accounts.id);
    };
    const loaded = () => window.google?.accounts?.id
      ? finish() : finish(new Error('Google tải xong nhưng chưa khởi tạo được. Hãy thử lại.'));
    const failed = () => finish(new Error('Không tải được đăng nhập Google. Kiểm tra kết nối mạng hoặc tiện ích chặn nội dung.'));
    const timer = setTimeout(() => finish(new Error('Google chưa phản hồi. Kiểm tra mạng rồi nhấn Thử lại.')), 15000);
    script.addEventListener('load', loaded); script.addEventListener('error', failed);
    if (!script.isConnected) document.head.appendChild(script);
  });
  return pending;
}
