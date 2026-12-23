import React, { useState } from 'react';
import api from '../services/api';
import ModalDialog from './ModalDialog';
import './NotificationStyles.css';
export default function MuteConversationModal({
  conversation,
  onClose,
  onChanged,
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const update = async (minutes) => {
    setBusy(true);
    setError('');
    try {
      if (minutes === null)
        await api.delete(`/conversations/${conversation.id}/mute`);
      else await api.put(`/conversations/${conversation.id}/mute`, { minutes });
      await onChanged?.();
      onClose();
    } catch {
      setError('Không thay đổi được cài đặt thông báo.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog title="Tắt thông báo cuộc trò chuyện" onClose={onClose}>
      <div className="notification-content">
        <p>Thông báo vẫn được lưu trong hộp thông báo.</p>
        {[
          [60, '1 giờ'],
          [480, '8 giờ'],
          [1440, '24 giờ'],
          [0, 'Đến khi bật lại'],
          [null, 'Bật thông báo'],
        ].map(([minutes, label]) => (
          <button
            className="mute-option"
            key={label}
            disabled={busy}
            onClick={() => update(minutes)}
          >
            {label}
          </button>
        ))}
        {error && <p role="alert">{error}</p>}
      </div>
    </ModalDialog>
  );
}
