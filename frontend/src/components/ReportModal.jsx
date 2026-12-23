import React, { useState } from 'react';
import api from '../services/api';
import ModalDialog from './ModalDialog';
import './ReportModal.css';
export const REPORT_REASONS = { SPAM: 'Spam / quảng cáo', HARASSMENT: 'Quấy rối / bắt nạt', INAPPROPRIATE: 'Nội dung không phù hợp', OTHER: 'Lý do khác' };
export default function ReportModal({ targetUserId, messageId, targetName, onClose }) {
  const [reason, setReason] = useState('SPAM');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const submit = async event => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError('');
    try { await api.post('/reports', { targetUserId, messageId, reason, details }); setSent(true); }
    catch (err) { setError(err.response?.status === 429 ? 'Bạn đã gửi đủ 5 báo cáo trong giờ qua. Vui lòng thử lại sau.' : 'Không gửi được báo cáo. Vui lòng kiểm tra kết nối và thử lại.'); }
    finally { setBusy(false); }
  };
  return <ModalDialog title="Báo cáo vi phạm" onClose={() => { if (!busy) onClose(); }}>
    {sent ? <div className="report-form"><p role="status">Đã gửi báo cáo riêng tư đến quản trị viên. Cảm ơn bạn đã giúp giữ cộng đồng an toàn.</p><button onClick={onClose}>Đóng</button></div> :
      <form className="report-form" onSubmit={submit}>
        <p>Báo cáo {targetName || (messageId ? 'tin nhắn này' : 'người dùng này')}. Chỉ quản trị viên có thể xem báo cáo của bạn.</p>
        <label>Lý do<select value={reason} onChange={e => setReason(e.target.value)} disabled={busy}>{Object.entries(REPORT_REASONS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
        <label>Thông tin thêm (không bắt buộc)<textarea rows={4} maxLength={2000} value={details} onChange={e => setDetails(e.target.value)} disabled={busy} /></label>
        <small>{details.length}/2000 ký tự</small>
        {error && <p role="alert">{error}</p>}
        <button className="report-primary" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi báo cáo'}</button>
      </form>}
  </ModalDialog>;
}
