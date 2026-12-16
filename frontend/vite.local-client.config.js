import { defineConfig, mergeConfig } from 'vite';
import existingConfig from './vite.config.js';

// Keep the user's existing Vite file untouched. Only this optional local-client mode overrides proxy targets.
export default defineConfig(async environment => {
  const existing = typeof existingConfig === 'function'
    ? await existingConfig(environment) : await existingConfig;
  const target = process.env.GOC_BACKEND_TARGET || 'http://localhost:8081';
  const url = new URL(target);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/')
    throw new Error('GOC_BACKEND_TARGET must be a backend origin, for example http://192.168.1.170:8081');
  return mergeConfig(existing, {
    server: {
      host: '127.0.0.1', port: 5174, strictPort: true,
      headers: { 'Referrer-Policy': 'no-referrer-when-downgrade', 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' },
      proxy: {
        '/api': { target: url.origin, changeOrigin: true },
        '/ws': { target: url.origin, ws: true, changeOrigin: true },
      },
    },
  });
});
