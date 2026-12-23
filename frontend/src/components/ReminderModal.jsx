import React, { useEffect, useState } from 'react';
import api from '../services/api';
import ModalDialog from './ModalDialog';
import './NotificationStyles.css';
export default function ReminderModal({ conversation, onClose }) {
  const [rows, setRows] = useState([]),
    [page, setPage] = useState(0),
    [title, setTitle] = useState(''),
    [date, setDate] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const load = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.get(
        `/conversations/${conversation.id}/reminders`,
        { params: { page } },
      );
      setRows(data);
    } catch {
      setError('Không tải được lời nhắc. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    load();
  }, [conversation.id, page]);
  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post(`/conversations/${conversation.id}/reminders`, {
        title,
        dueAt: new Date(date).toISOString(),
      });
      setTitle('');
      setDate('');
      await load();
    } catch {
      setError(
        'Không tạo được lời nhắc. Chọn thời gian từ 1 phút đến 1 năm; mỗi nhóm tối đa 50 lời nhắc đang chờ.',
      );
    } finally {
      setBusy(false);
    }
  };
  const cancel = async (row) => {
    if (!window.confirm('Hủy lời nhắc này?')) return;
    setBusy(true);
    try {
      await api.delete(`/conversations/${conversation.id}/reminders/${row.id}`);
      await load();
    } catch {
      setError('Không thể hủy lời nhắc này.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog title="Lời nhắc nhóm" onClose={onClose}>
      <div className="notification-content">
        <form onSubmit={create}>
          <label>
            Tiêu đề
            <input
              maxLength={160}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Ngày và giờ
            <input
              type="datetime-local"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <p>Thời gian theo múi giờ của thiết bị.</p>
          <button disabled={busy}>Tạo lời nhắc</button>
        </form>
        {error && <p role="alert">{error}</p>}
        {busy && <p role="status">Đang tải…</p>}
        <button disabled={busy} onClick={load}>
          Làm mới
        </button>
        {!busy && !rows.length && <p>Chưa có lời nhắc.</p>}
        <ul>
          {rows.map((row) => (
            <li key={row.id}>
              <strong>{row.title}</strong>
              <time>{new Date(row.dueAt).toLocaleString('vi-VN')}</time>
              <span>{row.deliveredAt ? 'Đã gửi' : 'Đang chờ'}</span>
              {row.canCancel && (
                <button disabled={busy} onClick={() => cancel(row)}>
                  Hủy lời nhắc
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="notification-pages">
          <button
            disabled={busy || page === 0}
            onClick={() => setPage(page - 1)}
          >
            Trước
          </button>
          <span>Trang {page + 1}</span>
          <button
            disabled={busy || rows.length < 20}
            onClick={() => setPage(page + 1)}
          >
            Tiếp
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
