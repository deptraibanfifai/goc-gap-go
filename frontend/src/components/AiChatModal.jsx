import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../services/api';
import {
  Bot, Send, X, Sparkles, RotateCcw, Copy, Check,
  SquarePen, Maximize2, Minimize2, MessageSquareHeart,
  BookOpen, Coffee, Compass,
} from 'lucide-react';
import './AiChatStyles.css';

const STARTERS = [
  {
    icon: MessageSquareHeart,
    title: 'Gợi ý lời mời gặp mặt',
    desc: 'Viết lời mời đi cà phê tự nhiên, lịch sự',
    prompt: 'Gợi ý giúp tôi 3 cách nhắn tin mời bạn mới quen đi cà phê cuối tuần sao cho tự nhiên và lịch sự.',
  },
  {
    icon: BookOpen,
    title: 'Ý tưởng buổi đọc sách',
    desc: 'Hoạt động nhẹ nhàng cho nhóm nhỏ',
    prompt: 'Lên ý tưởng cho một buổi đọc sách và trò chuyện cuối tuần cùng nhóm bạn khoảng 4-5 người.',
  },
  {
    icon: Coffee,
    title: 'Mở đầu cuộc trò chuyện',
    desc: 'Bắt chuyện với người cùng sở thích',
    prompt: 'Gợi ý vài câu mở đầu cuộc trò chuyện thú vị khi làm quen với một người thích âm nhạc và nhiếp ảnh.',
  },
  {
    icon: Compass,
    title: 'Kế hoạch dạo phố cuối tuần',
    desc: 'Lịch trình thư giãn nửa ngày',
    prompt: 'Gợi ý lịch trình đi dạo, ăn uống và chụp ảnh nhẹ nhàng vào chiều Chủ nhật.',
  },
];

const FOLLOW_UPS = [
  'Viết ngắn gọn hơn nữa',
  'Đổi giọng điệu thân thiện hơn',
  'Cho thêm 2 ví dụ khác',
];

function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={idx} className="ai-inline-code">{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function FormattedText({ text }) {
  const blocks = String(text || '').split(/\n{2,}/);
  return (
    <div className="ai-formatted-text">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n');
        const isList = lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l));
        if (isList) {
          return (
            <ul key={bIdx} className="ai-formatted-list">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInline(line.replace(/^\s*([-*•]|\d+\.)\s+/, ''))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx}>
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInline(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function formatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export default function AiChatModal({ onClose }) {
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const nextId = useRef(1);
  const busy = useRef(false);
  const request = useRef(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement;
    inputRef.current?.focus();
    const dialog = dialogRef.current;
    const onKey = (event) => {
      if (event.key === 'Escape') { event.stopPropagation(); closeRef.current(); }
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button:not(:disabled), textarea:not(:disabled)')];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    dialog.addEventListener('keydown', onKey);
    return () => {
      request.current?.abort();
      dialog.removeEventListener('keydown', onKey);
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/ai/config').then(({ data }) => active && setProvider(data)).catch(() => active && setProvider(null));
    api.get('/ai/history')
      .then(({ data }) => {
        if (!active || !Array.isArray(data)) return;
        setMessages(data.map((item) => ({
          id: `db-${item.id}`,
          sender: item.role === 'user' ? 'user' : 'ai',
          text: item.content,
          status: 'answered',
          createdAt: item.createdAt,
        })));
      })
      .catch(() => {})
      .finally(() => active && setLoadingHistory(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, loadingHistory]);

  const sendQuestion = async (text, retryId = null) => {
    const clean = text.trim();
    if (!clean || busy.current) return;
    busy.current = true;
    setLoading(true);
    const id = retryId ?? `local-${nextId.current++}`;
    const nowIso = new Date().toISOString();

    setMessages((previous) => (retryId == null
      ? [...previous, { id, sender: 'user', text: clean, status: 'pending', createdAt: nowIso }]
      : previous.map((m) => (m.id === id ? { ...m, status: 'pending', error: '' } : m))));

    const controller = new AbortController();
    request.current = controller;
    try {
      const { data } = await api.post('/ai/chat', { prompt: clean }, { signal: controller.signal, timeout: 90000 });
      if (controller.signal.aborted) return;
      if (!data?.response?.trim()) throw new Error('AI trả về nội dung trống. Hãy thử lại.');
      const answerId = `local-${nextId.current++}`;
      setMessages((previous) => [
        ...previous.map((m) => (m.id === id ? { ...m, status: 'answered', error: '' } : m)),
        { id: answerId, sender: 'ai', text: data.response, createdAt: new Date().toISOString() },
      ]);
    } catch (failure) {
      if (controller.signal.aborted) return;
      const detail = failure.response?.data?.message || failure.response?.data?.detail
        || (failure.code === 'ECONNABORTED' ? 'Backend chưa phản hồi trong 90 giây. Kiểm tra log backend rồi thử lại.'
          : failure.response ? `Dịch vụ AI trả lỗi HTTP ${failure.response.status}.`
            : failure.request ? 'Không nhận được phản hồi từ backend. Kiểm tra backend đang chạy.' : failure.message);
      setMessages((previous) => previous.map((m) => (m.id === id ? { ...m, status: 'failed', error: detail } : m)));
    } finally {
      if (!controller.signal.aborted) { busy.current = false; setLoading(false); }
    }
  };

  const handleSend = (event) => {
    event?.preventDefault();
    const text = prompt.trim();
    if (!text || busy.current) return;
    setPrompt('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    sendQuestion(text);
  };

  const handleClear = async () => {
    if (busy.current || clearing || messages.length === 0) return;
    setClearing(true);
    try {
      await api.delete('/ai/history');
      setMessages([]);
    } catch {
      // Keep UI responsive even if backend clear fails temporarily.
    } finally {
      setClearing(false);
      inputRef.current?.focus();
    }
  };

  const copyText = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {}
  };

  const lastUserPrompt = [...messages].reverse().find((m) => m.sender === 'user')?.text;
  const hasConversation = messages.length > 0;

  return createPortal(
    <div className="ai-chat-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section
        ref={dialogRef}
        className={`ai-chat-dialog ${expanded ? 'is-expanded' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Trợ lý Thông minh AI"
      >
        <header className="ai-chat-heading">
          <span className="ai-chat-logo"><Bot size={22} /></span>
          <div className="ai-chat-title-wrap">
            <h2>
              Trợ lý AI
              <span className="ai-status-pill"><Sparkles size={11} /> Đã lưu lịch sử</span>
            </h2>
            <p>{provider ? `${provider.provider} · ${provider.model}` : 'Đang kết nối model AI…'}</p>
          </div>
          <div className="ai-chat-head-actions">
            {hasConversation && (
              <button
                type="button"
                className="ai-head-btn"
                onClick={handleClear}
                disabled={loading || clearing}
                title="Bắt đầu cuộc trò chuyện mới"
                aria-label="Cuộc trò chuyện mới"
              >
                <SquarePen size={17} />
                <span className="ai-head-btn-label">Mới</span>
              </button>
            )}
            <button
              type="button"
              className="ai-head-icon-btn"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Thu gọn cửa sổ' : 'Mở rộng cửa sổ'}
              aria-label={expanded ? 'Thu gọn cửa sổ' : 'Mở rộng cửa sổ'}
            >
              {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
            <button type="button" className="ai-chat-close" onClick={onClose} aria-label="Đóng trợ lý AI">
              <X size={19} />
            </button>
          </div>
        </header>

        <div className="ai-chat-messages" role="log" aria-label="Cuộc trò chuyện với AI" aria-live="polite" aria-relevant="additions text">
          {loadingHistory ? (
            <div className="ai-history-loading">
              <Sparkles size={18} />
              <span>Đang tải lịch sử trò chuyện…</span>
            </div>
          ) : !hasConversation ? (
            <div className="ai-welcome-hero">
              <div className="ai-welcome-emblem"><Sparkles size={26} /></div>
              <h3>Tôi có thể giúp gì cho bạn hôm nay?</h3>
              <p>Mọi câu hỏi và câu trả lời của bạn sẽ được lưu tự động để tiếp tục bất cứ lúc nào.</p>
              <div className="ai-starter-grid">
                {STARTERS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      className="ai-starter-card"
                      disabled={loading}
                      onClick={() => sendQuestion(item.prompt)}
                    >
                      <span className="ai-starter-icon"><Icon size={17} /></span>
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.desc}</small>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            messages.map((message, index) => {
              const isLastAi = message.sender === 'ai' && index === messages.length - 1;
              return (
                <div key={message.id} className={`ai-chat-row ${message.sender === 'user' ? 'is-user' : 'is-ai'}`}>
                  {message.sender === 'ai' && <span className="ai-chat-avatar" aria-hidden="true"><Bot size={16} /></span>}
                  <div className="ai-chat-message-stack">
                    <div className="ai-chat-bubble">
                      {message.sender === 'ai' ? <FormattedText text={message.text} /> : message.text}
                    </div>
                    <div className="ai-chat-meta-row">
                      {message.createdAt && <span className="ai-chat-delivery">{formatTime(message.createdAt)}</span>}
                      {message.sender === 'user' && (
                        <span className="ai-chat-delivery">
                          · {message.status === 'pending' ? 'Đang chờ AI…' : message.status === 'failed' ? 'Lỗi gửi' : 'Đã lưu'}
                        </span>
                      )}
                      {message.sender === 'ai' && (
                        <div className="ai-bubble-actions">
                          <button type="button" onClick={() => copyText(message.id, message.text)} title="Sao chép câu trả lời">
                            {copiedId === message.id ? <><Check size={13} /> Đã chép</> : <><Copy size={13} /> Chép</>}
                          </button>
                          {isLastAi && lastUserPrompt && !loading && (
                            <button type="button" onClick={() => sendQuestion(lastUserPrompt)} title="Tạo lại câu trả lời khác">
                              <RotateCcw size={13} /> Tạo lại
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {message.status === 'failed' && (
                      <div className="ai-chat-failure" role="alert">
                        <p>{message.error}</p>
                        <button type="button" disabled={loading} onClick={() => sendQuestion(message.text, message.id)}>
                          <RotateCcw size={14} /> Thử lại câu hỏi này
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          {loading && (
            <div className="ai-chat-waiting" role="status">
              <span className="ai-typing-dots"><i /><i /><i /></span>
              <span>AI đang suy nghĩ câu trả lời…</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {hasConversation && !loading && (
          <div className="ai-followups" aria-label="Gợi ý hỏi tiếp">
            {FOLLOW_UPS.map((chip) => (
              <button key={chip} type="button" onClick={() => sendQuestion(chip)}>{chip}</button>
            ))}
          </div>
        )}

        <form onSubmit={handleSend} className="ai-chat-composer">
          <div className="ai-composer-box">
            <textarea
              ref={inputRef}
              rows={1}
              aria-label="Câu hỏi cho AI"
              placeholder="Hỏi AI bất kỳ điều gì… (Enter để gửi, Shift+Enter xuống dòng)"
              value={prompt}
              maxLength={4000}
              onChange={(e) => {
                setPrompt(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 130)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <span className="ai-char-count">{prompt.length}/4000</span>
          </div>
          <button type="submit" className="ai-send-btn" disabled={!prompt.trim() || loading} aria-label="Gửi câu hỏi">
            <Send size={18} />
          </button>
        </form>
      </section>
    </div>,
    document.body,
  );
}
