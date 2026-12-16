import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sticker, X } from 'lucide-react';
import { STICKERS } from '../utils/stickers';

export default function StickerPicker({ disabled, onSelect }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = event => {
      if (!panel.current?.contains(event.target) && !button.current?.contains(event.target)) setOpen(false);
    };
    const escape = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const rect = button.current?.getBoundingClientRect();
  const width = Math.min(320, window.innerWidth - 24);
  const style = rect ? {
    left: Math.min(rect.left, window.innerWidth - width - 12),
    top: Math.max(12, rect.top - 274), width,
  } : undefined;
  return <>
    <button ref={button} type="button" className="chat-sticker-trigger" disabled={disabled}
      title="Gửi sticker" aria-label="Chọn sticker" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Sticker size={21} />
    </button>
    {open && createPortal(<section ref={panel} className="chat-sticker-panel" style={style} role="dialog" aria-label="Chọn sticker">
      <header><strong>Sticker</strong><button type="button" onClick={() => setOpen(false)} aria-label="Đóng sticker"><X size={18} /></button></header>
      <div className="chat-sticker-grid">{STICKERS.map(sticker => <button type="button" key={sticker.id}
        title={sticker.label} aria-label={`Gửi sticker ${sticker.label}`} onClick={() => {
          onSelect(sticker.id); setOpen(false);
        }}><span style={{ backgroundColor: sticker.color }}>{sticker.emoji}</span><small>{sticker.label}</small></button>)}</div>
    </section>, document.body)}
  </>;
}
