import { useLayoutEffect } from 'react';
export default function LiquidGlassTheme() {
  useLayoutEffect(() => {
    const sync = () => { document.documentElement.dataset.glassTheme = localStorage.getItem('goc_gap_go_theme') === 'dark' ? 'dark' : 'light'; };
    sync(); window.addEventListener('storage', sync); window.addEventListener('goc-theme-change', sync);
    return () => { window.removeEventListener('storage', sync); window.removeEventListener('goc-theme-change', sync); };
  }, []);
  return null;
}
