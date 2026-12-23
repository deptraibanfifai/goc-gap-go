import React from 'react';
import { Pin, PinOff } from 'lucide-react';

export default function PinnedMessages({ messages, onUnpin, busy, canManage }) {
  if (!messages.length) return null;
  return <details className="chat-pins">
    <summary><Pin size={16} /> {messages.length} tin nhắn đã ghim</summary>
    <ul>{messages.map(message => <li key={message.id}><div><strong>{message.senderName || 'Tin nhắn'}</strong>
      <p>{message.messageType === 'AUDIO' ? 'Tin nhắn thoại' : message.messageType === 'IMAGE' ? 'Ảnh đính kèm'
        : message.messageType === 'FILE' ? 'Tệp đính kèm' : message.content}</p></div>
      {canManage && <button type="button" disabled={busy} aria-label="Bỏ ghim tin nhắn" onClick={() => onUnpin(message)}><PinOff size={18} /></button>}
    </li>)}</ul>
  </details>;
}
