import React, { useState } from 'react';
import { useChat } from '../context/ChatContext';
import { getChatTheme } from '../utils/chatTheme';
import { X, Check } from 'lucide-react';

const PRESETS = [
  { name: 'Cam đất', value: '#c65a20' },
  { name: 'Nâu ấm', value: '#8b5e3c' },
  { name: 'Cam mật ong', value: '#d88742' },
  { name: 'Đỏ gạch', value: '#b64e32' },
  { name: 'Kem đào', value: '#f1c9a8' },
  { name: 'Cam hoàng hôn', value: '#d88742,#f3c9a8' },
  { name: 'Đất nung', value: '#b64e32,#e89a68' },
  { name: 'Cà phê sữa', value: '#8b5e3c,#d9b18f' },
  { name: 'Đào nhẹ', value: '#f3c9a8,#fff0e3' },
  { name: 'Cam kem', value: '#e89a68,#fff4e9' },
  { name: 'Hồng đất', value: '#c47a69,#f1c9a8' },
  { name: 'Cát sáng', value: '#c99d70,#f7e4cf' },
];

export default function ThemePicker({ currentColor, onClose }) {
  const { updateTheme } = useChat();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Đổi màu đoạn chat">
      <div className="bg-white/90 backdrop-blur-xl rounded-2xl max-w-sm w-full p-5 shadow-xl border border-white">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800">Màu đoạn chat</h3>
          <button type="button" onClick={onClose} aria-label="Đóng" className="text-slate-500 hover:text-slate-700 p-1 rounded-lg"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-xs text-slate-500 my-3">Chọn màu đơn hoặc gradient cho tin nhắn của bạn.</p>
        <div className="grid grid-cols-4 gap-3 my-4">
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
                className="aspect-square rounded-2xl flex items-center justify-center shadow-md hover:scale-105 transition transform disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c65a20]"
                title={name}
                aria-label={name}
                aria-pressed={selected}
              >
                {selected && <Check className="w-6 h-6 drop-shadow" />}
              </button>
            );
          })}
        </div>
        {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}
