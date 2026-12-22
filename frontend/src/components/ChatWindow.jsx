import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCall } from '../calls/CallProvider';
import EmojiPicker from './EmojiPicker';
import StickerPicker from './StickerPicker';
import { stickerContent } from '../utils/stickers';
import { Phone, Video, ArrowLeft, Activity, Moon, Sun } from 'lucide-react';
import CallPreflight from '../calls/CallPreflight';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import MessageBubble from './MessageBubble';
import GroupSettings from './GroupSettings';
import ContactProfileModal from './ContactProfileModal';
import { createTypingNotifier } from '../utils/typingNotifier';
import api from '../services/api';
import { backendResourceUrl } from '../services/backendConfig';
import ThemePicker from './ThemePicker';
import { getChatTheme } from '../utils/chatTheme';
import { Send, Bot, Palette, Users, Info, Paperclip, Search, X, ChevronDown, ChevronRight, Image as ImageIcon, FileText, Pencil } from 'lucide-react';

export default function ChatWindow({ onBack }) {
  const { user } = useAuth();
  const { startCall, calling } = useCall();
  const { activeConversation, messages, loadingMessages, sendMessage, sendTyping, typingUsers, reactMessage, onlineUserIds, uploadFile, editMessage, deleteMessage, updateNickname, syncWallpaper } = useChat();
  const [inputText, setInputText] = useState('');
  const [preflight, setPreflight] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [contactOpen, setContactOpen] = useState(false);
  const typingNotifier = useMemo(() => createTypingNotifier(typing => sendTyping(typing, activeConversation?.id)), [activeConversation?.id, sendTyping]);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sectionOpen, setSectionOpen] = useState({ settings: true, media: true });
  const [error, setError] = useState('');
  const [friendStatus, setFriendStatus] = useState(null);
  const [friendChecking, setFriendChecking] = useState(false);
  const [nicknameOpen, setNicknameOpen] = useState(false);
  const [nicknameMemberId, setNicknameMemberId] = useState('');
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [nicknameSaving, setNicknameSaving] = useState(false);
  const [wallpaperUrl, setWallpaperUrl] = useState(null);
  const [darkTheme, setDarkTheme] = useState(() => localStorage.getItem('goc_gap_go_theme') === 'dark');
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const wallpaperRef = useRef(null);
  const searchRef = useRef(null);
  const searchRequestRef = useRef(0);
  const messagesScrollRef = useRef(null);
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const syncTheme = () => setDarkTheme(localStorage.getItem('goc_gap_go_theme') === 'dark');
    window.addEventListener('goc-theme-change', syncTheme);
    window.addEventListener('storage', syncTheme);
    return () => {
      window.removeEventListener('goc-theme-change', syncTheme);
      window.removeEventListener('storage', syncTheme);
    };
  }, []);

  const toggleTheme = () => {
    const next = darkTheme ? 'light' : 'dark';
    localStorage.setItem('goc_gap_go_theme', next);
    setDarkTheme(next === 'dark');
    window.dispatchEvent(new Event('goc-theme-change'));
  };

  // Run after the loaded messages are rendered, including when switching conversations.
  useLayoutEffect(() => {
    if (loadingMessages || searchOpen || !stickToBottomRef.current) return;
    const element = messagesScrollRef.current;
    if (!element) return;
    const toBottom = () => { element.scrollTop = element.scrollHeight; };
    toBottom();
    const frame = requestAnimationFrame(toBottom);
    return () => cancelAnimationFrame(frame);
  }, [activeConversation?.id, loadingMessages, messages.length, searchOpen]);

  useEffect(() => {
    stickToBottomRef.current = true;
    searchRequestRef.current += 1;
    setSearch('');
    setSearchResults(null);
    setSearchOpen(false);
    setInfoOpen(false);
    setError('');
    setContactOpen(false);
    setPreflight(false);
    setReplyTo(null);
    setInputText('');
    setNicknameOpen(false);
    setNicknameMemberId('');
    setNicknameDraft('');
  }, [activeConversation?.id]);

  useEffect(() => {
    const onHidden = () => { if (document.visibilityState !== 'visible') typingNotifier.stop(); };
    document.addEventListener('visibilitychange', onHidden);
    return () => { typingNotifier.stop(); document.removeEventListener('visibilitychange', onHidden); };
  }, [typingNotifier]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const other = activeConversation?.type === 'DIRECT'
      ? activeConversation.members?.find(member => member.id !== user?.id) : null;
    if (!other) { setFriendStatus(null); setFriendChecking(false); return; }
    let alive = true;
    setFriendStatus(null);
    setFriendChecking(true);
    const refreshFriendStatus = () => api.get(`/friends/${other.id}`).then(({ data }) => {
      if (alive) setFriendStatus(data?.status || 'NONE');
    }).catch(() => { if (alive) setFriendStatus('NONE'); })
      .finally(() => { if (alive) setFriendChecking(false); });
    refreshFriendStatus();
    const interval = window.setInterval(refreshFriendStatus, 10000);
    return () => { alive = false; window.clearInterval(interval); };
  }, [activeConversation?.id, user?.id]);

  useEffect(() => {
    setWallpaperUrl(activeConversation?.wallpaperUrl || null);
  }, [activeConversation?.id, activeConversation?.wallpaperUrl]);

  if (!activeConversation) {
    return (
      <div className="chat-empty chat-main flex-1 flex flex-col items-center justify-center text-slate-500 p-6">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4 text-slate-300">
          <Users className="w-8 h-8" />
        </div>
        <h3 className="text-base font-semibold text-slate-600">Chưa chọn cuộc trò chuyện</h3>
        <p className="text-xs text-slate-400 mt-1">Chọn một người bạn hoặc tạo nhóm để bắt đầu trò chuyện.</p>
      </div>
    );
  }

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    if (activeConversation.type === 'DIRECT') {
      const other = activeConversation.members?.find(member => member.id !== user?.id);
      try {
        const { data } = await api.get(`/friends/${other.id}`);
        if (data?.status !== 'ACCEPTED') {
          setFriendStatus(data?.status || 'NONE');
          setError('Hai người cần kết bạn trước khi nhắn tin.');
          return;
        }
      } catch { setError('Chưa kiểm tra được trạng thái kết bạn. Vui lòng thử lại.'); return; }
    }
    const success = await sendMessage(inputText, 'TEXT', replyTo?.id);
    if (success) {
      setInputText('');
      setReplyTo(null);
      typingNotifier.stop();
    } else setError('Chưa kết nối máy chủ. Vui lòng thử lại.');
  };

  const sendSticker = async id => {
    const success = await sendMessage(stickerContent(id), 'TEXT');
    if (!success) setError('Chưa kết nối máy chủ. Vui lòng thử lại.');
  };

  const handleTextChange = (event) => {
    setInputText(event.target.value);
    if (activeConversation.type !== 'DIRECT' || friendStatus === 'ACCEPTED') typingNotifier.change(event.target.value);
  };

  const getHeaderTitle = () => {
    if (activeConversation.type === 'GROUP') return activeConversation.title;
    const other = activeConversation.members?.find((m) => m.id !== user?.id);
    return other?.nickname || other?.fullName || 'Người dùng';
  };

  const memberName = (id, fallback) => activeConversation.members?.find(member => String(member.id) === String(id))?.nickname || fallback;
  const editNickname = member => {
    setNicknameMemberId(String(member.id));
    setNicknameDraft(member.nickname || '');
    setNicknameOpen(true);
    setError('');
  };
  const saveNickname = async event => {
    event.preventDefault();
    setNicknameSaving(true);
    try {
      await updateNickname(Number(nicknameMemberId), nicknameDraft.trim());
      setNicknameOpen(false);
      setError('');
    } catch (failure) {
      setError(failure.response?.data?.message || 'Không đổi được biệt danh.');
    } finally { setNicknameSaving(false); }
  };

  const isOnline = () => {
    if (activeConversation.type === 'GROUP') return false;
    const other = activeConversation.members?.find((m) => m.id !== user?.id);
    return other ? onlineUserIds.has(other.id) : false;
  };

  const themeColor = activeConversation.themeColor || '#c65a20';
  const chatTheme = getChatTheme(themeColor);
  const otherMember = activeConversation.members?.find((m) => m.id !== user?.id);
  const avatar = activeConversation.type === 'GROUP'
    ? `https://api.dicebear.com/7.x/identicon/svg?seed=${activeConversation.id}`
    : backendResourceUrl(otherMember?.avatarUrl) || 'https://api.dicebear.com/7.x/bottts/svg?seed=user';
  const media = messages.filter((m) => !m.deleted && ['IMAGE', 'FILE'].includes(m.messageType));

  const closeSearch = () => {
    searchRequestRef.current += 1;
    setSearchOpen(false);
    setSearch('');
    setSearchResults(null);
  };
  const openSearch = () => {
    setInfoOpen(false);
    setSearchOpen(true);
  };

  const doSearch = async (event) => {
    event.preventDefault();
    if (!search.trim()) return setSearchResults(null);
    const conversationId = activeConversation.id;
    const requestId = ++searchRequestRef.current;
    try {
      const { data } = await api.get('/messages/search', { params: { conversationId, keyword: search.trim() } });
      if (requestId === searchRequestRef.current) { setSearchResults(data); setError(''); }
    } catch (e) { if (requestId === searchRequestRef.current) setError(e.response?.data?.message || 'Không tìm được tin nhắn'); }
  };
  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setError('Tệp vượt quá giới hạn 20 MB');
      event.target.value = '';
      return;
    }
    try { await uploadFile(file); setError(''); }
    catch (e) { setError(e.response?.data?.message || `Tải tệp thất bại${e.response?.status ? ` (HTTP ${e.response.status})` : ''}. Chỉ nhận PNG/JPEG/WebP/PDF/TXT, tối đa 20 MB.`); }
    event.target.value = '';
  };

  const handleWallpaper = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 20 * 1024 * 1024) {
      setError('Ảnh nền phải là PNG hoặc JPEG, tối đa 20 MB.');
      return;
    }
    try {
      const form = new FormData();
      form.append('file', file);
      const { data } = await api.post(`/conversations/${activeConversation.id}/wallpaper`, form, { headers: { 'Content-Type': undefined } });
      setWallpaperUrl(data.wallpaperUrl);
      syncWallpaper?.(activeConversation.id, data.wallpaperUrl);
      setError('');
    } catch (failure) { setError(failure.response?.data?.message || 'Không lưu được ảnh nền cuộc trò chuyện.'); }
  };

  const removeWallpaper = async () => {
    try {
      await api.delete(`/conversations/${activeConversation.id}/wallpaper`);
      setWallpaperUrl(null);
      syncWallpaper?.(activeConversation.id, null);
      setError('');
    } catch (failure) { setError(failure.response?.data?.message || 'Không xóa được ảnh nền cuộc trò chuyện.'); }
  };

  return (
    <main className="chat-main flex-1 flex h-full overflow-hidden relative min-w-0" style={{ '--chat-accent': chatTheme.accent, '--chat-accent-text': chatTheme.text }}>
      <div className="chat-center flex-1 flex flex-col min-w-0 overflow-hidden">
      <div className="chat-header v2-chat-header">
        <div className="v2-chat-person">
          <button type="button" className="v2-mobile-back v2-icon" onClick={onBack} aria-label="Về danh sách tin nhắn"><ArrowLeft size={20} /></button>
          <button type="button" className="v2-avatar chat-contact-avatar" onClick={() => activeConversation.type === 'DIRECT' ? setContactOpen(true) : setInfoOpen(true)} aria-label="Xem thông tin người đang trò chuyện">
            <img src={avatar} alt="" />{activeConversation.type === 'DIRECT' && isOnline() && <i />}
          </button>
          <div><h2>{getHeaderTitle()}</h2><p>{activeConversation.type === 'GROUP' ? `${activeConversation.members?.length || 0} thành viên` : isOnline() ? 'Đang hoạt động' : 'Không trực tuyến'}</p></div>
        </div>
        <div className="v2-chat-actions">
          {activeConversation.type === 'DIRECT' && <div className="v2-call-capsule">
            <button type="button" className="v2-icon" aria-label="Gọi thoại" title={friendStatus === 'ACCEPTED' ? 'Gọi thoại' : 'Cần kết bạn để gọi'} disabled={calling || friendStatus !== 'ACCEPTED'} onClick={() => { setPreflight(false); startCall(activeConversation, 'audio'); }}><Phone size={18} /></button>
            <button type="button" className="v2-icon" aria-label="Gọi video" title={friendStatus === 'ACCEPTED' ? 'Gọi video' : 'Cần kết bạn để gọi'} disabled={calling || friendStatus !== 'ACCEPTED'} onClick={() => { setPreflight(false); startCall(activeConversation, 'video'); }}><Video size={19} /></button>
          </div>}
          <button type="button" className={`v2-icon ${preflight ? 'selected' : ''}`} onClick={() => setPreflight(value => !value)} aria-label="Kiểm tra cuộc gọi" title="Kiểm tra mic, camera và kết nối"><Activity size={18} /></button>
          <button type="button" className={`v2-icon ${infoOpen ? 'selected' : ''}`} onClick={() => setInfoOpen(value => !value)} aria-label="Thông tin đoạn chat" aria-expanded={infoOpen}><Info size={19} /></button>
          <button type="button" className="v2-icon v2-mobile-theme-toggle" onClick={toggleTheme} aria-label={darkTheme ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'} title={darkTheme ? 'Giao diện sáng' : 'Giao diện tối'}>{darkTheme ? <Sun size={18} /> : <Moon size={18} />}</button>
        </div>
      </div>
      {preflight && <CallPreflight onClose={() => setPreflight(false)} />}

      {searchOpen && <form onSubmit={doSearch} className="chat-search flex gap-2 items-center px-4 py-3">
        <Search className="w-4 h-4 text-slate-500 shrink-0" />
        <input ref={searchRef} className="chat-search-input min-w-0 flex-1" aria-label="Từ khóa tìm kiếm trong cuộc trò chuyện" placeholder="Tìm tin nhắn trong cuộc trò chuyện..." value={search} onChange={e => { searchRequestRef.current += 1; setSearch(e.target.value); setSearchResults(null); }} />
        <button type="submit" className="chat-search-submit">Tìm</button>
        <button type="button" onClick={closeSearch} className="chat-icon-button" aria-label="Đóng tìm kiếm"><X className="w-4 h-4" /></button>
      </form>}
      {error && <p role="alert" className="text-xs text-red-600 px-4 py-2">{error}</p>}

      {/* Messages List Area */}
      <div ref={messagesScrollRef} className="chat-messages flex-1 overflow-y-auto p-4 space-y-3"
        onScroll={event => { if (!loadingMessages) { const el = event.currentTarget; stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; } }}
        onLoadCapture={() => { const el = messagesScrollRef.current; if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight; }}
        style={wallpaperUrl ? { backgroundImage: `linear-gradient(var(--m-wallpaper-tint, rgba(255, 250, 246, .16)), var(--m-wallpaper-tint, rgba(255, 250, 246, .16))), url("${backendResourceUrl(wallpaperUrl)}")`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' } : undefined}>
        {searchResults && <p className="chat-results-count" role="status">{searchResults.length} tin nhắn phù hợp</p>}
        {loadingMessages ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-6 h-6 border-2 border-[#c65a20] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : (searchResults || messages).length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <p className="text-xs">{searchResults ? 'Không tìm thấy tin nhắn phù hợp.' : 'Chưa có tin nhắn nào. Hãy gửi lời chào đầu tiên! 👋'}</p>
          </div>
        ) : (
          (searchResults || messages).map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isMine={msg.senderId === user?.id}
              showSender={activeConversation.type === 'GROUP'}
              themeColor={themeColor}
              currentUserId={user?.id}
              senderDisplayName={memberName(msg.senderId, msg.senderName)}
              onReply={() => { setReplyTo(msg); setSearchOpen(false); }}
              onReact={async (emoji) => { try { await reactMessage(msg.id, emoji); } catch { setError('Không thể thả cảm xúc.'); } }}
              onEdit={async content => { try { await editMessage(msg.id, content); } catch (e) { setError('Không sửa được tin nhắn'); } }}
              onDelete={async () => { try { await deleteMessage(msg.id); } catch (e) { setError('Không xóa được tin nhắn'); } }}
            />
          ))
        )}
      </div>

      {/* Message Input Box */}
      <div className="chat-composer p-3 shrink-0">
        {activeConversation.type === 'DIRECT' && friendStatus !== 'ACCEPTED' &&
          <p className="chat-friend-notice">{friendChecking ? 'Đang kiểm tra quan hệ bạn bè...' : 'Cần kết bạn để tiếp tục nhắn tin riêng.'} <Link to="/">Đến cộng đồng</Link></p>}
        <div className="chat-typing-slot" aria-live="polite" aria-atomic="true">{Object.keys(typingUsers).length > 0 && <div className="chat-typing"><span className="chat-typing-dots" aria-hidden="true"><i /><i /><i /></span><span>{Object.values(typingUsers).map(entry => entry.name).join(', ')} đang nhập...</span></div>}</div>
        {replyTo && <div className="chat-reply-draft"><span>Trả lời {replyTo.senderName}: {replyTo.deleted ? 'Tin nhắn đã xóa' : replyTo.messageType === 'TEXT' ? replyTo.content : 'Ảnh hoặc tệp'}</span><button type="button" onClick={() => setReplyTo(null)} aria-label="Bỏ trả lời"><X size={15} /></button></div>}
        <form onSubmit={handleSend} className="flex items-center space-x-2">
          <input ref={fileRef} type="file" className="hidden" accept="image/png,image/jpeg,image/webp,application/pdf,text/plain" onChange={handleFile} />
          <div className="chat-compose-tools">
            <button type="button" disabled={activeConversation.type === 'DIRECT' && friendStatus !== 'ACCEPTED'}
              className="chat-icon-button chat-attach-button" title="Gửi ảnh hoặc tệp" aria-label="Gửi ảnh hoặc tệp"
              onClick={() => fileRef.current?.click()}><Paperclip size={20} /></button>
            <EmojiPicker disabled={activeConversation.type === 'DIRECT' && friendStatus !== 'ACCEPTED'} onSelect={emoji => {
              const input = inputRef.current;
              const start = input?.selectionStart ?? inputText.length;
              const end = input?.selectionEnd ?? start;
              setInputText(text => text.slice(0, start) + emoji + text.slice(end));
              requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(start + emoji.length, start + emoji.length); });
            }} />
            <StickerPicker disabled={activeConversation.type === 'DIRECT' && friendStatus !== 'ACCEPTED'} onSelect={sendSticker} />
            <button type="button" disabled={activeConversation.type === 'DIRECT' && friendStatus !== 'ACCEPTED'}
              className="chat-ai-mention-button" title="Nhắc AI trong cuộc trò chuyện" aria-label="Nhắc AI trong cuộc trò chuyện"
              onClick={() => { setInputText(text => `${text}${text && !/\s$/.test(text) ? ' ' : ''}@AI `); inputRef.current?.focus(); }}>
              <Bot size={20} /><span className="chat-ai-tool-label">AI</span>
            </button>
          </div>
          <textarea
            aria-label="Viết tin nhắn"
            ref={inputRef}
            rows={1}
            maxLength={4000}
            disabled={activeConversation.type === 'DIRECT' && friendStatus !== 'ACCEPTED'}
            placeholder="Viết tin nhắn…"
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); handleSend(event); } }}
            onInput={event => { event.currentTarget.style.height = 'auto'; event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 130)}px`; }}
            value={inputText}
            onChange={handleTextChange}
            onBlur={() => typingNotifier.stop()}
            className="chat-message-input flex-1 min-w-0 px-4 py-2.5 rounded-xl text-sm outline-none transition"
          />
          <button
            type="submit"
            aria-label="Gửi tin nhắn"
            disabled={!inputText.trim() || (activeConversation.type === 'DIRECT' && friendStatus !== 'ACCEPTED')}
            style={{ background: chatTheme.background, color: chatTheme.text }}
            className="p-2.5 text-white rounded-xl hover:opacity-90 disabled:opacity-40 transition shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
        <p className="v2-composer-hint">Enter để gửi · Shift + Enter để xuống dòng</p>
      </div>

      </div>
      {infoOpen && <>
        <button className="chat-info-backdrop" type="button" aria-label="Đóng thông tin đoạn chat" onClick={() => setInfoOpen(false)} />
        <aside className="chat-info" aria-label="Thông tin cuộc trò chuyện">
          <div className="chat-info-top">
            <h3>Thông tin đoạn chat</h3>
            <button type="button" className="chat-icon-button" aria-label="Đóng thông tin" onClick={() => setInfoOpen(false)}><X className="w-4 h-4" /></button>
          </div>
          <div className="chat-info-profile">
            <img src={avatar} alt="" />
            <h3>{getHeaderTitle()}</h3>
            <p>{activeConversation.type === 'GROUP' ? `${activeConversation.members?.length || 0} thành viên` : isOnline() ? 'Đang hoạt động' : 'Không trực tuyến'}</p>
            <button type="button" className="chat-info-quick" onClick={openSearch}><Search className="w-5 h-5" /><span>Tìm kiếm</span></button>
          </div>
          <div className="chat-info-section">
            <button type="button" className="chat-info-heading" aria-expanded={sectionOpen.settings} onClick={() => setSectionOpen((v) => ({ ...v, settings: !v.settings }))}>
              Tùy chỉnh đoạn chat {sectionOpen.settings ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {sectionOpen.settings && <div className="chat-info-options">
              <button type="button" onClick={() => editNickname(activeConversation.type === 'DIRECT' ? otherMember : activeConversation.members?.find(member => member.id !== user?.id) || activeConversation.members?.[0])}><Pencil size={18} /> Đổi biệt danh</button>
              {nicknameOpen && <form className="chat-nickname-form" onSubmit={saveNickname}>
                {activeConversation.type === 'GROUP' && <select value={nicknameMemberId} onChange={event => {
                  setNicknameMemberId(event.target.value);
                  setNicknameDraft(activeConversation.members?.find(member => String(member.id) === event.target.value)?.nickname || '');
                }} aria-label="Chọn thành viên đổi biệt danh">
                  {activeConversation.members?.map(member => <option key={member.id} value={member.id}>{member.nickname || member.fullName}</option>)}
                </select>}
                <input aria-label="Biệt danh trong đoạn chat" maxLength={60} value={nicknameDraft} onChange={event => setNicknameDraft(event.target.value)} placeholder="Để trống để dùng tên thật" />
                <div><button type="submit" disabled={nicknameSaving}>{nicknameSaving ? 'Đang lưu...' : 'Lưu biệt danh'}</button><button type="button" onClick={() => setNicknameOpen(false)}>Hủy</button></div>
              </form>}
              <button type="button" onClick={() => setShowThemePicker(true)}><span className="chat-color-swatch" style={{ background: chatTheme.background, color: chatTheme.text }}><Palette size={17} /></span> Đổi màu đoạn chat</button>
              <input ref={wallpaperRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleWallpaper} aria-label="Chọn ảnh nền cuộc trò chuyện" />
              <button type="button" onClick={() => wallpaperRef.current?.click()}><ImageIcon size={18} /> Đổi ảnh nền từ máy</button>
              {wallpaperUrl && <button type="button" onClick={removeWallpaper}><X size={18} /> Bỏ ảnh nền</button>}
              {activeConversation.type === 'GROUP' && <button type="button" onClick={() => setShowGroupSettings(true)}><Users size={18} /> Quản lý nhóm</button>}
            </div>}
          </div>
          <div className="chat-info-section">
            <button type="button" className="chat-info-heading" aria-expanded={sectionOpen.media} onClick={() => setSectionOpen((v) => ({ ...v, media: !v.media }))}>
              Ảnh và tệp {sectionOpen.media ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {sectionOpen.media && <div className="chat-info-media">
              {media.length ? media.map((m) => <div key={m.id} className="chat-media-item">{m.messageType === 'IMAGE' ? <ImageIcon size={17} /> : <FileText size={17} />}<span>{m.messageType === 'IMAGE' ? 'Ảnh' : 'Tệp'} · {m.senderName || 'Thành viên'}</span></div>) : <p>Chưa có ảnh hoặc tệp nào.</p>}
            </div>}
          </div>
        </aside>
      </>}
      {contactOpen && otherMember && <ContactProfileModal member={otherMember} online={isOnline()} onClose={() => setContactOpen(false)} />}
      {/* Theme Picker Modal */}
      {showThemePicker && (
        <ThemePicker
          currentColor={themeColor}
          onClose={() => setShowThemePicker(false)}
        />
      )}
      {showGroupSettings && <GroupSettings onClose={() => setShowGroupSettings(false)} />}
    </main>
  );
}
