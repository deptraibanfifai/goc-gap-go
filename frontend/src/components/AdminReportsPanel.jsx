import React, { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { REPORT_REASONS } from './ReportModal';
import './AdminReportsPanel.css';
const statuses = { OPEN: 'Chưa xử lý', RESOLVED: 'Đã xử lý', DISMISSED: 'Đã bác bỏ' };
export default function AdminReportsPanel() {
  const [status, setStatus] = useState('OPEN'), [page, setPage] = useState(0);
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const request = useRef(0);
  const load = async () => {
    const seq = ++request.current; setLoading(true); setError('');
    try { const res = await api.get('/admin/reports', { params: { status, page, size: 20 } }); if (seq === request.current) setData(res.data); }
    catch { if (seq === request.current) { setData(null); setError('Không tải được báo cáo. Vui lòng thử lại.'); } }
    finally { if (seq === request.current) setLoading(false); }
  };
  useEffect(() => { setSelected(null); load(); return () => { request.current++; }; }, [status, page]);
  const decide = async next => {
    if (busy || !selected || !window.confirm(`Xác nhận ${next === 'RESOLVED' ? 'đánh dấu đã xử lý' : 'bác bỏ'} báo cáo #${selected.id}?`)) return;
    setBusy(true); setError('');
    try { await api.put(`/admin/reports/${selected.id}`, { status: next, note }); setSelected(null); await load(); }
    catch (err) { setError(err.response?.status === 409 ? 'Báo cáo đã được người khác xử lý. Hãy tải lại danh sách.' : 'Không lưu được quyết định. Vui lòng thử lại.'); }
    finally { setBusy(false); }
  };
  return <section className="admin-reports" aria-label="Báo cáo vi phạm">
    <div className="admin-reports-tools"><label>Trạng thái<select disabled={busy} value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}>{Object.entries(statuses).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label><button disabled={loading || busy} onClick={load}>Tải lại</button></div>
    {error && <p role="alert">{error}</p>}{loading && <p role="status">Đang tải báo cáo…</p>}
    {!loading && data?.content?.length === 0 && <p>Không có báo cáo trong mục này.</p>}
    {!loading && <ul className="admin-report-list">{data?.content?.map(report => <li key={report.id}><button disabled={busy} onClick={() => { setSelected(report); setNote(report.adminNote || ''); }}><strong>#{report.id} · {report.targetName}</strong><span>{REPORT_REASONS[report.reason]} · Người gửi: {report.reporterName}</span><small>{new Date(report.createdAt).toLocaleString('vi-VN')}</small></button></li>)}</ul>}
    <nav aria-label="Trang báo cáo"><button disabled={page === 0 || busy || loading} onClick={() => setPage(p => p - 1)}>Trang trước</button><span>Trang {page + 1}</span><button disabled={!data || page + 1 >= data.totalPages || busy || loading} onClick={() => setPage(p => p + 1)}>Trang sau</button></nav>
    {selected && <article className="admin-report-detail"><h3>Báo cáo #{selected.id}</h3><p>Người gửi: {selected.reporterName} (#{selected.reporterId})</p><p>Người bị báo cáo: {selected.targetName} (#{selected.targetUserId})</p><p>{REPORT_REASONS[selected.reason]} · {statuses[selected.status]}</p>
      {selected.messageId && <><h4>Nội dung tin nhắn #{selected.messageId} lúc báo cáo</h4><blockquote>{selected.messageSnapshot || '(Trống)'}</blockquote></>}
      <h4>Thông tin thêm</h4><p className="report-text">{selected.details || 'Không có'}</p>
      {selected.status === 'OPEN' ? <><label>Ghi chú quản trị (riêng tư)<textarea rows={3} maxLength={2000} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></label><p>Quyết định này không tự động khóa tài khoản.</p><div className="admin-reports-tools"><button disabled={busy} onClick={() => decide('RESOLVED')}>Đánh dấu đã xử lý</button><button disabled={busy} onClick={() => decide('DISMISSED')}>Bác bỏ</button></div></> : <><p className="report-text">Ghi chú: {selected.adminNote || 'Không có'}</p><p>Người xử lý: #{selected.reviewerId} · {selected.reviewedAt && new Date(selected.reviewedAt).toLocaleString('vi-VN')}</p></>}
      <button disabled={busy} onClick={() => setSelected(null)}>Đóng chi tiết</button>
    </article>}
  </section>;
}
