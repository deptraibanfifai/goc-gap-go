import React, { useState } from 'react';
import { Forward, Check } from 'lucide-react';
import ModalDialog from './ModalDialog';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import './ChatTools.css';

export default function ForwardMessageModal({ message, onClose }) {
  const { user } = useAuth();
  const { conversations, forwardMessage } = useChat();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const nameOf = conversation => conversation.type === 'GROUP' ? conversation.title
    : conversation.members?.find(member => member.id !== user.id)?.fullName || 'Cuộc trò chuyện';
  const options = conversations.filter(conversation => conversation.id !== message.conversationId
    && nameOf(conversation)?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  return <ModalDialog title="Chuyển tiếp tin nhắn" onClose={onClose}>
    <div className="chat-tool-form">
      {sent ? <div className="voice-status"><Check size={32} /><p>Đã chuyển tiếp tin nhắn.</p><button type="button" onClick={onClose}>Đóng</button></div> : <>
        <label>Tìm người hoặc nhóm<input value={query} maxLength={100} disabled={busy}
          onChange={event => setQuery(event.target.value)} placeholder="Nhập tên cuộc trò chuyện" /></label>
        {error && <p role="alert" className="chat-tool-error">{error}</p>}
        {!options.length && <p>Không tìm thấy cuộc trò chuyện khác phù hợp.</p>}
        <ul className="chat-tool-list">{options.map(conversation => <li key={conversation.id}>
          <button type="button" disabled={busy} onClick={async () => {
            setBusy(true);
            setError('');
            try { await forwardMessage(message.id, conversation); setSent(true); }
            catch (failure) { setError(failure.response?.data?.message || 'Không chuyển tiếp được tin nhắn. Hãy thử lại.'); }
            finally { setBusy(false); }
          }}><span>{nameOf(conversation)}</span><Forward size={18} /></button>
        </li>)}</ul>
      </>}
    </div>
  </ModalDialog>;
}
