const viteEnv = import.meta.env || {};
const configuredBackendOrigin = (viteEnv.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

if (configuredBackendOrigin) {
  const parsed = new URL(configuredBackendOrigin);
  const isLocalHost = ['localhost', '127.0.0.1'].includes(parsed.hostname);
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password ||
      parsed.pathname !== '/' || parsed.search || parsed.hash ||
      (viteEnv.PROD && parsed.protocol !== 'https:' && !isLocalHost)) {
    throw new Error('VITE_API_BASE_URL must be a backend origin (HTTPS in production), without a path or credentials.');
  }
}

export const BACKEND_ORIGIN = configuredBackendOrigin;
export const API_CONFIGURATION_ERROR = viteEnv.PROD && !BACKEND_ORIGIN
  ? 'Thiếu VITE_API_BASE_URL. Hãy cấu hình URL HTTPS của backend trên Vercel rồi build lại frontend.'
  : '';
export const API_BASE_URL = BACKEND_ORIGIN ? `${BACKEND_ORIGIN}/api` : '/api';

export function backendResourceUrl(url, backendOrigin = BACKEND_ORIGIN) {
  return url?.startsWith('/api/') && backendOrigin ? `${backendOrigin}${url}` : url;
}

export function getWebSocketUrl() {
  if (API_CONFIGURATION_ERROR) return null;
  if (BACKEND_ORIGIN) {
    const backend = new URL(BACKEND_ORIGIN);
    const protocol = backend.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${backend.host}/ws-native`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws-native`;
}
