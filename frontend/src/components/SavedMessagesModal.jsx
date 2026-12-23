import React, { useEffect, useState } from 'react';
import { Bookmark, ArrowUpRight, Trash2 } from 'lucide-react';
import ModalDialog from './ModalDialog';
import { useChat } from '../context/ChatContext';
import api from '../services/api';
import { getSticker } from '../utils/stickers';
import './SavedMessages.css';
import { parseMusicMessage } from '../utils/music';
import MusicCard from './MusicCard';

export default function SavedMessagesModal({ onClose }) {
  const { conversations, setActiveConversation, setMessageSaved } = useChat();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setItems([]);
    setError('');
    api.get('/messages/saved', { params: { page } }).then(({ data }) => {
      if (active) setItems(data);
    }).catch(() => {
      if (active) setError('Không tải được tin đã lưu. Hãy thử lại.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, retry]);

  const remove = async id => {
    setRemoving(id);
    setError('');
    try {
      await setMessageSaved(id, false);
      setItems(previous => previous.filter(item => item.message.id !== id));
      setRetry(value => value + 1);
    } catch { setError('Không thể bỏ lưu tin nhắn. Hãy thử lại.'); }
    finally { setRemoving(null); }
  };

  return <ModalDialog title="Tin nhắn đã lưu" onClose={onClose}>
    <div className="saved-messages">
      <p className="profile-hint">Chỉ bạn thấy danh sách này.</p>
      {error && <p role="alert" className="saved-error">{error}
        <button type="button" disabled={loading || removing !== null} onClick={() => setRetry(value => value + 1)}>Thử lại</button>
      </p>}
      {loading ? <p role="status">Đang tải tin đã lưu…</p> : <>
        {!error && !items.length && <div className="saved-empty"><Bookmark size={32} />
          <p>{page ? 'Đã hết danh sách.' : 'Chưa có tin nhắn đã lưu.'}</p>
          {!page && <p>Nhấn biểu tượng lưu bên cạnh thời gian của tin nhắn.</p>}
        </div>}
        <ul className="saved-list">
          {items.map(({ message, conversationTitle, savedAt }) => {
            const conversation = conversations.find(item => item.id === message.conversationId);
            const content = ['IMAGE', 'FILE', 'AUDIO'].includes(message.messageType)
              ? message.messageType === 'IMAGE' ? 'Ảnh đính kèm' : message.messageType === 'AUDIO' ? 'Tin nhắn thoại' : 'Tệp đính kèm'
              : getSticker(message.content)?.label || message.content;
            const music = message.messageType === 'TEXT' ? parseMusicMessage(message.content) : null;
            return <li key={message.id}>
              <strong>{conversationTitle || message.senderName || 'Cuộc trò chuyện'}</strong>
              {music ? <MusicCard link={music} note={music.note} /> : <p className="saved-content">{content}</p>}
              <small>Đã lưu {new Date(savedAt).toLocaleString('vi-VN')}</small>
              <div className="saved-actions">
                {conversation && <button type="button" onClick={() => {
                  setActiveConversation(conversation);
                  onClose();
                }}><ArrowUpRight size={16} /> Mở cuộc trò chuyện</button>}
                <button type="button" disabled={removing !== null}
                  onClick={() => remove(message.id)} aria-label="Bỏ lưu tin nhắn"><Trash2 size={16} /> Bỏ lưu</button>
              </div>
            </li>;
          })}
        </ul>
        <div className="saved-pagination">
          <button type="button" disabled={!page || removing !== null} onClick={() => setPage(page - 1)}>Trang trước</button>
          <span>Trang {page + 1}</span>
          <button type="button" disabled={items.length < 30 || removing !== null} onClick={() => setPage(page + 1)}>Trang sau</button>
        </div>
      </>}
    </div>
  </ModalDialog>;
}
