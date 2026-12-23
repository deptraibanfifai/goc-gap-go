import React, { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { useChat } from '../context/ChatContext';
import ModalDialog from './ModalDialog';
import './NotificationStyles.css';

export default function NotificationsModal({ onClose, onChanged }) {
  const { conversations, setActiveConversation } = useChat();
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [readingIds, setReadingIds] = useState(new Set());
  const [error, setError] = useState('');
  const [permission, setPermission] = useState(() =>
    typeof Notification === 'undefined' ? null : Notification.permission,
  );
  const enableNotifications = async () => {
    try {
      const result = await Notification.requestPermission();
      if (mounted.current) setPermission(result);
    } catch {
      if (mounted.current)
        setError('Không thể yêu cầu quyền thông báo trình duyệt.');
    }
  };
  const mounted = useRef(false);
  const requestVersion = useRef(0);
  const reading = useRef(new Set());

  const load = async () => {
    const version = ++requestVersion.current;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.get('/notifications');
      if (mounted.current && version === requestVersion.current) setRows(data);
    } catch {
      if (mounted.current && version === requestVersion.current) {
        setError('Không tải được thông báo. Hãy thử lại.');
      }
    } finally {
      if (mounted.current && version === requestVersion.current) setBusy(false);
    }
  };

  useEffect(() => {
    mounted.current = true;
    load();
    const interval = setInterval(load, 15000);
    return () => {
      mounted.current = false;
      requestVersion.current += 1;
      clearInterval(interval);
    };
  }, []);

  const read = async (row) => {
    if (reading.current.has(row.id)) return false;
    reading.current.add(row.id);
    setReadingIds(new Set(reading.current));
    // An older inbox response must not overwrite a newly read notification.
    requestVersion.current += 1;
    setBusy(false);
    try {
      const { data } = await api.put(`/notifications/${row.id}/read`);
      if (!mounted.current) return false;
      requestVersion.current += 1;
      setBusy(false);
      setRows((old) => old.map((item) => (item.id === row.id ? data : item)));
      onChanged?.();
      return true;
    } catch {
      if (mounted.current) setError('Không đánh dấu đã đọc được.');
      return false;
    } finally {
      reading.current.delete(row.id);
      if (mounted.current) setReadingIds(new Set(reading.current));
    }
  };

  const open = async (row) => {
    if (!(await read(row))) return;
    const conversation = conversations.find(
      (item) => item.id === row.conversationId,
    );
    if (conversation) {
      setActiveConversation(conversation);
      onClose();
    } else {
      setError('Bạn không còn trong cuộc trò chuyện này.');
    }
  };

  return (
    <ModalDialog title="Thông báo" onClose={onClose}>
      <div className="notification-content">
        <p>50 thông báo gần nhất</p>
        {permission !== null && permission !== 'granted' && (
          <button onClick={enableNotifications}>
            Bật thông báo trình duyệt
          </button>
        )}
        {permission === 'denied' && (
          <p>
            Trình duyệt đang chặn thông báo. Bạn có thể cho phép trong cài đặt
            trang web của trình duyệt. Thông báo vẫn được lưu tại đây.
          </p>
        )}
        <button disabled={busy} onClick={load}>
          Làm mới
        </button>
        {busy && <p role="status">Đang tải…</p>}
        {error && <p role="alert">{error}</p>}
        {!busy && !rows.length && <p>Chưa có thông báo.</p>}
        <ul>
          {rows.map((row) => (
            <li
              key={row.id}
              className={row.readAt ? '' : 'notification-unread'}
            >
              <button
                className="notification-open"
                disabled={readingIds.has(row.id)}
                onClick={() => open(row)}
              >
                <strong>{row.title}</strong>
                <span>{row.body}</span>
                <time>{new Date(row.createdAt).toLocaleString('vi-VN')}</time>
              </button>
              {!row.readAt && (
                <button
                  disabled={readingIds.has(row.id)}
                  onClick={() => read(row)}
                >
                  Đánh dấu đã đọc
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </ModalDialog>
  );
}
