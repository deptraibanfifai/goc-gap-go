import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, MessageCircle, SquarePen } from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { backendResourceUrl } from '../services/backendConfig';
import StatusNotes from './StatusNotes';
import StoriesStrip from './StoriesStrip';
import { parseAlbum } from '../utils/album';

const preview = (message, me) => {
  if (!message) return 'Gửi lời chào đầu tiên';
  const prefix = message.senderId === me ? 'Bạn: ' : '';
  if (message.messageType === 'AUDIO' && !message.deleted) return prefix + 'Tin nhắn thoại';
  if (message.deleted) return prefix + 'Tin nhắn đã thu hồi';
  if (message.messageType === 'IMAGE') {
    const album = message.albumPreview || parseAlbum(message.content);
    if (album) return prefix + (album.caption || `Đã gửi ${album.images.length} ảnh`);
    return prefix + 'Đã gửi một ảnh';
  }
  if (message.messageType === 'FILE') return prefix + 'Đã gửi một tệp';
  if (/^\[sticker:[a-z-]+\]$/.test(message.content)) return prefix + 'Đã gửi một sticker';
  return prefix + message.content;
};
const clock = value => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
};
export default function Sidebar({ onOpenNewGroup, onSelectConversation }) {
  const { user } = useAuth();
  const { conversations, activeConversation, setActiveConversation, startDirectChat, onlineUserIds } = useChat();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const request = useRef(0);
  useEffect(() => {
    const version = ++request.current;
    setError('');
    if (!query.trim()) { setResults([]); setLoading(false); return; }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const [people, friends] = await Promise.all([
          api.get('/users/search', { params: { keyword: query.trim() } }), api.get('/friends'),
        ]);
        if (version !== request.current) return;
        const accepted = new Set(friends.data.filter(item => item.status === 'ACCEPTED').map(item => item.userId));
        setResults(people.data.filter(item => accepted.has(item.id)));
      } catch { if (version === request.current) setError('Không tải được danh sách bạn bè.'); }
      finally { if (version === request.current) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); if (version === request.current) request.current++; };
  }, [query]);
  const totalUnread = conversations.reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
  const items = conversations.filter(conv => filter === 'unread' ? conv.unreadCount > 0 : filter === 'groups' ? conv.type === 'GROUP' : true)
    .slice().sort((a, b) => {
      const timeA = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const timeB = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return (timeB || b.lastMessage?.id || 0) - (timeA || a.lastMessage?.id || 0);
    });
  const name = conv => conv.type === 'GROUP' ? conv.title || 'Nhóm trò chuyện'
    : (() => { const other = conv.members?.find(member => member.id !== user.id); return other?.nickname || other?.fullName || 'Người dùng'; })();
  const avatar = conv => conv.type === 'GROUP'
    ? `https://api.dicebear.com/7.x/identicon/svg?seed=${conv.id}`
    : backendResourceUrl(conv.members?.find(member => member.id !== user.id)?.avatarUrl);
  const open = async person => {
    try { await startDirectChat(person.id); setQuery(''); onSelectConversation?.(); }
    catch (failure) { setError(failure.response?.data?.message || 'Không mở được đoạn chat.'); }
  };
  return <aside className="chat-sidebar v2-inbox">
    <div className="v2-inbox-top"><div><span className="v2-eyebrow">GÓC GẶP GỠ</span><h1>Tin nhắn<span className="v2-unread-total">{totalUnread || conversations.length}</span></h1></div>
      <button type="button" className="v2-icon" onClick={onOpenNewGroup} aria-label="Tạo nhóm mới" title="Tạo nhóm mới"><SquarePen size={21} /></button>
    </div>
    <label className="v2-search"><Search size={18} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm bạn bè…" aria-label="Tìm kiếm bạn bè" /></label>
    <StoriesStrip />
    <StatusNotes onSelectConversation={onSelectConversation} />
    <div className="v2-inbox-tabs" role="group" aria-label="Lọc cuộc trò chuyện">
      {[['all','Tất cả'],['unread','Chưa đọc'],['groups','Nhóm']].map(([key,label]) => <button type="button" key={key} aria-pressed={filter === key} className={filter === key ? 'selected' : ''} onClick={() => setFilter(key)}>{label}</button>)}
    </div>
    <div className="chat-conversation-list v2-conversation-list">
      {error && <p role="alert" className="v2-list-error">{error}</p>}
      {query.trim() ? loading ? <p className="v2-list-empty" role="status">Đang tìm bạn bè…</p> : results.length ? results.map(person => <button key={person.id} type="button" className="v2-conversation" onClick={() => open(person)}>
        <span className="v2-avatar"><img src={backendResourceUrl(person.avatarUrl)} alt="" />{onlineUserIds.has(person.id) && <i />}</span><span className="v2-conversation-copy"><strong>{person.fullName}</strong><small>@{person.username}</small></span><MessageCircle size={17} />
      </button>) : <div className="v2-list-empty">Chưa tìm thấy bạn bè.<Link to="/">Đến cộng đồng</Link></div> : items.length ? items.map(conv => {
        const selected = conv.id === activeConversation?.id;
        const other = conv.members?.find(member => member.id !== user.id);
        return <button key={conv.id} type="button" className={`v2-conversation ${selected ? 'selected' : ''} ${conv.unreadCount ? 'unread' : ''}`} aria-current={selected ? 'true' : undefined} title={name(conv)} onClick={() => { setActiveConversation(conv); onSelectConversation?.(); }}>
          <span className="v2-avatar"><img src={avatar(conv)} alt="" />{conv.type === 'GROUP' ? <b><Users size={10} /></b> : onlineUserIds.has(other?.id) && <i />}</span>
          <span className="v2-conversation-copy"><span className="v2-conversation-name"><strong>{name(conv)}</strong><time>{clock(conv.lastMessage?.createdAt)}</time></span><span className="v2-conversation-preview"><small>{preview(conv.lastMessage, user.id)}</small>{conv.unreadCount > 0 && <b>{conv.unreadCount > 99 ? '99+' : conv.unreadCount}</b>}</span></span>
        </button>;
      }) : <div className="v2-list-empty"><MessageCircle size={30} /><strong>{filter === 'unread' ? 'Bạn đã đọc hết tin nhắn' : filter === 'groups' ? 'Chưa có nhóm nào' : 'Bắt đầu một cuộc trò chuyện'}</strong><span>Tìm bạn bè hoặc tạo một nhóm mới.</span></div>}
    </div>
    <div className="v2-inbox-footer"><span className="v2-avatar"><img src={backendResourceUrl(user.avatarUrl)} alt="" /><i /></span><div><strong>{user.fullName}</strong><small>Chào bạn, rất vui được kết nối.</small></div></div>
  </aside>;
}
