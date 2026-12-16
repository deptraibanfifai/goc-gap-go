import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Smile, Search, X } from 'lucide-react';

const GROUPS = [
  ['Mặt cười', '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😋 😎 🤩 🥳 😏 😔 😢 😭 😡 🤔 🫠 😴 😮 😱'],
  ['Cử chỉ', '👍 👎 👏 🙌 🫶 🤝 👋 ✌️ 🤞 🤟 💪 🙏 👌 💯 🎉 ✨ 🔥'],
  ['Trái tim', '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💖 💕 💓 💔'],
  ['Cuộc sống', '🌸 🌷 🌻 🌈 ☀️ 🌙 ⭐ 🍀 🐱 🐶 🦋 ☕ 🍰 🎂 🍕 🎵 🎮 📚 💻 ⚽ ✈️ 🎁'],
];
const fold = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export default function EmojiPicker({ onSelect, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState({});
  const button = useRef(null), panel = useRef(null), search = useRef(null);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = button.current.getBoundingClientRect();
      const height = Math.min(365, window.innerHeight - 28);
      const below = window.innerHeight - rect.bottom;
      setPosition({ left: Math.max(12, Math.min(rect.left - 15, window.innerWidth - Math.min(340, window.innerWidth - 24) - 12)),
        top: rect.top > height + 12 ? rect.top - height - 10 : Math.max(12, Math.min(rect.bottom + 10, window.innerHeight - height - 12)), height });
    };
    place(); search.current?.focus();
    const outside = event => {
      if (!panel.current?.contains(event.target) && !button.current?.contains(event.target)) setOpen(false);
    };
    const key = event => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', key);
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key);
      window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  return <>
    <button ref={button} type="button" className="glass-emoji-trigger" disabled={disabled} aria-label="Chèn biểu cảm" aria-expanded={open} onClick={() => { setOpen(value => !value); setQuery(''); }}><Smile size={22} /></button>
    {open && !disabled && createPortal(<section ref={panel} className="glass-emoji-panel" style={position} role="dialog" aria-label="Chọn emoji">
      <header><strong>Thêm một cảm xúc</strong><button type="button" onClick={() => { setOpen(false); button.current?.focus(); }} aria-label="Đóng emoji"><X size={18} /></button></header>
      <label><Search size={16} /><input ref={search} value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm nhóm: mặt cười, trái tim…" aria-label="Tìm nhóm emoji" /></label>
      <div className="glass-emoji-scroll">{GROUPS.filter(([name]) => fold(name).includes(fold(query))).map(([name, values]) => <div key={name}><h3>{name}</h3><div className="glass-emoji-grid">{values.split(' ').map(emoji => <button type="button" key={emoji} aria-label={`Chèn ${emoji}`} onClick={() => { onSelect(emoji); setOpen(false); }}>{emoji}</button>)}</div></div>)}
      {!GROUPS.some(([name]) => fold(name).includes(fold(query))) && <p>Không tìm thấy nhóm emoji.</p>}</div>
    </section>, document.body)}
  </>;
}
