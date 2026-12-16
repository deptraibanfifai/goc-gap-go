import React, { useEffect, useRef } from 'react';
export const CHAT_REACTIONS = [['👍', 'Thích'], ['❤️', 'Yêu thích'], ['🥰', 'Thương thương'], ['😂', 'Haha'], ['😮', 'Wow'], ['😢', 'Buồn'], ['😡', 'Phẫn nộ']];
export default function ReactionPicker({ onChoose, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.querySelector('button')?.focus();
    const outside = event => { if (!ref.current?.contains(event.target) && !event.target.closest('[aria-label="Thả cảm xúc"]')) onClose(); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [onClose]);
  return <div ref={ref} className="chat-emoji-picker glass-reactions" role="group" aria-label="Chọn cảm xúc" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
    {CHAT_REACTIONS.map(([emoji, name]) => <button type="button" key={emoji} aria-label={name} title={name} onClick={() => onChoose(emoji)}>{emoji}</button>)}
  </div>;
}
