export const STICKERS = [
  { id: 'wave', label: 'Chào bạn', emoji: '👋', color: '#d7efe6' },
  { id: 'heart', label: 'Thương bạn', emoji: '💜', color: '#efdaeb' },
  { id: 'laugh', label: 'Vui quá', emoji: '😂', color: '#f7dfb7' },
  { id: 'cheer', label: 'Cố lên', emoji: '🎉', color: '#d8e8f0' },
  { id: 'thanks', label: 'Cảm ơn', emoji: '🌻', color: '#f8e8bb' },
  { id: 'coffee', label: 'Hẹn cà phê', emoji: '☕', color: '#e7d9cb' },
];

export const stickerContent = id => `[sticker:${id}]`;
export const getSticker = content => STICKERS.find(sticker => stickerContent(sticker.id) === content);
