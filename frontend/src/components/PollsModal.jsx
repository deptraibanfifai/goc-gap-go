import React, { useEffect, useRef, useState } from 'react';
import ModalDialog from './ModalDialog';
import api from '../services/api';
import './PollStyles.css';

export default function PollsModal({ conversation, onClose }) {
  const [polls, setPolls] = useState([]);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [readError, setReadError] = useState('');
  const alive = useRef(true);
  const base = '/conversations/' + conversation.id + '/polls';
  useEffect(() => {
    alive.current = true;
    const timer = setInterval(() => setRevision(v => v + 1), 15000);
    return () => { alive.current = false; clearInterval(timer); };
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(base, { params: { page } }).then(({ data }) => {
      if (active) { setPolls(data); setReadError(''); }
    }).catch(() => { if (active) setReadError('Không tải được bình chọn. Hãy thử lại.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [base, page, revision]);
  const mutate = async (path, body, method = 'put') => {
    setBusy(true); setError('');
    try {
      await api[method](base + path, body);
      if (alive.current) setRevision(v => v + 1);
      return true;
    } catch (e) {
      if (alive.current) setError(e.response?.data?.message || 'Không cập nhật được bình chọn. Hãy thử lại.');
      return false;
    } finally { if (alive.current) setBusy(false); }
  };
  const create = async event => {
    event.preventDefault();
    const clean = options.map(o => o.trim());
    if (new Set(clean.map(o => o.toLocaleLowerCase())).size !== clean.length) {
      setError('Các lựa chọn không được trùng nhau.'); return;
    }
    if (await mutate('', { question: question.trim(), options: clean }, 'post')) {
      if (alive.current) { setQuestion(''); setOptions(['', '']); setPage(0); }
    }
  };
  return <ModalDialog title="Bình chọn của nhóm" onClose={onClose}>
    <div className="group-polls">
      <form className="poll-create" onSubmit={create}>
        <label>Câu hỏi<input required maxLength={200} value={question} disabled={busy}
          onChange={e => setQuestion(e.target.value)} /></label>
        {options.map((option, index) => <label key={index}>Lựa chọn {index + 1}
          <input required maxLength={80} value={option} disabled={busy}
            onChange={e => setOptions(values => values.map((v, i) => i === index ? e.target.value : v))} />
        </label>)}
        <div className="poll-actions">
          <button type="button" disabled={busy || options.length === 6} onClick={() => setOptions(v => [...v, ''])}>Thêm lựa chọn</button>
          <button type="button" disabled={busy || options.length === 2} onClick={() => setOptions(v => v.slice(0, -1))}>Bớt lựa chọn cuối</button>
          <button type="submit" disabled={busy || !question.trim() || options.some(o => !o.trim())}>Tạo bình chọn</button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="poll-actions"><button type="button" disabled={busy || loading} onClick={() => setRevision(v => v + 1)}>Làm mới / Thử lại</button></div>
      {readError && <p role="alert">{readError}</p>}
      {loading && <p role="status">Đang tải bình chọn…</p>}
      {!loading && !readError && polls.length === 0 && <p>Chưa có bình chọn trên trang này.</p>}
      {!readError && <div className="poll-list">{polls.map(poll => <article key={poll.id} className="poll-card" aria-label={poll.question}>
        <h3>{poll.question}</h3><p className="poll-meta">{poll.creatorName} · {poll.closed ? 'Đã đóng' : 'Đang mở'} · {poll.counts.reduce((a, b) => a + b, 0)} phiếu</p>
        <div className="poll-options">{poll.options.map((option, index) => <button key={index} type="button"
          aria-pressed={poll.userChoice === index} disabled={busy || loading || poll.closed}
          onClick={() => mutate('/' + poll.id + '/vote', { optionIndex: index })}>
          <span>{poll.userChoice === index ? '✓ ' : ''}{option}</span><strong>{poll.counts[index]} phiếu</strong>
        </button>)}</div>
        {poll.canClose && !poll.closed && <button type="button" disabled={busy || loading} onClick={() => {
          if (window.confirm('Đóng bình chọn này? Sau khi đóng sẽ không thể đổi phiếu.')) mutate('/' + poll.id + '/close');
        }}>Đóng bình chọn</button>}
      </article>)}</div>}
      <nav className="poll-actions" aria-label="Trang bình chọn">
        <button type="button" disabled={page === 0 || loading || busy} onClick={() => setPage(v => v - 1)}>Trang trước</button>
        <span>Trang {page + 1}</span>
        <button type="button" disabled={polls.length < 20 || loading || busy || !!readError} onClick={() => setPage(v => v + 1)}>Trang sau</button>
      </nav>
    </div>
  </ModalDialog>;
}
