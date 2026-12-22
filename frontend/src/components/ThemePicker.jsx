import React, { useState } from 'react';
import { useChat } from '../context/ChatContext';
import { getChatTheme } from '../utils/chatTheme';
import { X, Check } from 'lucide-react';

const PRESETS = [
  // Tông ấm thương hiệu
  { name: 'Cam đất', value: '#c65a20' },
  { name: 'Nâu ấm', value: '#8b5e3c' },
  { name: 'Cam mật ong', value: '#d88742' },
  { name: 'Đỏ gạch', value: '#b64e32' },
  { name: 'Kem đào', value: '#f1c9a8' },
  { name: 'Cam hoàng hôn', value: '#d88742,#f3c9a8' },
  { name: 'Đất nung', value: '#b64e32,#e89a68' },
  { name: 'Cà phê sữa', value: '#8b5e3c,#d9b18f' },
  // Bảng màu đa sắc & gradient trước đó
  { name: 'Xanh ngọc', value: '#57C6AC' },
  { name: 'Xanh dương', value: '#0284c7' },
  { name: 'Tím Direct', value: '#514cff' },
  { name: 'Tím chàm', value: '#6366f1' },
  { name: 'Xanh lục', value: '#059669' },
  { name: 'Hồng đậm', value: '#e11d48' },
  { name: 'Hồng đào', value: '#ff9a9e,#fad0c4' },
  { name: 'Tím hồng', value: '#a18cd1,#fbc2eb' },
  { name: 'Cam hồng', value: '#fad0c4,#ffd1ff' },
  { name: 'Xanh lá', value: '#d4fc79,#96e6a1' },
  { name: 'Xanh biển', value: '#84fab0,#8fd3f4' },
  { name: 'Xanh hồng', value: '#a8edea,#fed6e3' },
  { name: 'Tím nhạt', value: '#cd9cf2,#f6f3ff' },
  // Bổ sung thêm
  { name: 'Hoàng hôn rực', value: '#f97316,#ec4899' },
  { name: 'Biển sâu', value: '#0284c7,#2dd4bf' },
  { name: 'Tím đêm', value: '#4f46e5,#9333ea' },
  { name: 'Rừng thông', value: '#0f766e,#34d399' },
  { name: 'Vàng nắng', value: '#f59e0b,#fde68a' },
  { name: 'Than chì', value: '#334155,#64748b' },
];

export default function ThemePicker({ currentColor, onClose }) {
  const { updateTheme } = useChat();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const initialStops = (currentColor || '#c65a20').split(',').filter((c) => /^#[0-9a-fA-F]{6}$/.test(c));
  const [customA, setCustomA] = useState(initialStops[0] || '#c65a20');
  const [customB, setCustomB] = useState(initialStops[1] || '');

  const handleSelect = async (value) => {
    setSaving(true);
    setError('');
    try {
      await updateTheme(value);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu màu đoạn chat. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const customValue = customB ? `${customA},${customB}` : customA;
  const customTheme = getChatTheme(customValue);

  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-sm z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Đổi màu đoạn chat" onClick={onClose}>
      <div
        className="rounded-2xl max-w-md w-full p-5 shadow-xl border max-h-[90dvh] overflow-y-auto"
        style={{ background: 'var(--gg-float)', color: 'var(--gg-ink)', borderColor: 'var(--gg-line)', backdropFilter: 'blur(22px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--gg-line)' }}>
          <h3 className="text-sm font-bold">Màu đoạn chat</h3>
          <button type="button" onClick={onClose} aria-label="Đóng" className="p-1 rounded-lg opacity-75 hover:opacity-100"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-xs my-3" style={{ color: 'var(--gg-muted)' }}>Chọn màu đơn, gradient hoặc tự phối màu cho tin nhắn của bạn.</p>
        <div className="grid grid-cols-5 gap-2.5 my-3">
          {PRESETS.map(({ name, value }) => {
            const selected = currentColor?.toLowerCase() === value.toLowerCase();
            const theme = getChatTheme(value);
            return (
              <button
                key={value}
                type="button"
                disabled={saving}
                onClick={() => handleSelect(value)}
                style={{ background: theme.background, color: theme.text }}
                className="aspect-square rounded-2xl flex items-center justify-center shadow-md hover:scale-105 transition transform disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--gg-accent)]"
                title={name}
                aria-label={name}
                aria-pressed={selected}
              >
                {selected && <Check className="w-5 h-5 drop-shadow" />}
              </button>
            );
          })}
        </div>
        <div className="mt-4 pt-3 border-t flex items-center justify-between gap-2 flex-wrap" style={{ borderColor: 'var(--gg-line)' }}>
          <div className="flex items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <span style={{ color: 'var(--gg-muted)' }}>Màu 1</span>
              <input type="color" value={customA} onChange={(e) => setCustomA(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" aria-label="Chọn màu thứ nhất" />
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <span style={{ color: 'var(--gg-muted)' }}>Màu 2</span>
              <input type="color" value={customB || customA} onChange={(e) => setCustomB(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" aria-label="Chọn màu thứ hai" />
            </label>
            {customB && (
              <button type="button" onClick={() => setCustomB('')} className="text-[11px] underline" style={{ color: 'var(--gg-muted)' }}>
                1 màu
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSelect(customValue)}
            style={{ background: customTheme.background, color: customTheme.text }}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-50"
          >
            Áp dụng màu tùy chỉnh
          </button>
        </div>
        {error && <p role="alert" className="text-xs text-red-500 mt-2">{error}</p>}
      </div>
    </div>
  );
}
