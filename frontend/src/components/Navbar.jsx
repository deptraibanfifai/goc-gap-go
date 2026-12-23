import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, LogOut, MessageCircle, Shield, UsersRound, Moon, Sun, Bookmark, Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { backendResourceUrl } from '../services/backendConfig';
import ProfileModal from './ProfileModal';
import SavedMessagesModal from './SavedMessagesModal';
import NotificationsModal from './NotificationsModal';
import { useChat } from '../context/ChatContext';
export default function Navbar({ onOpenAiChat }) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { notifications = [], refreshNotifications } = useChat();
  const unread = notifications.filter(item => !item.readAt).length;
  const [dark, setDark] = useState(() => localStorage.getItem('goc_gap_go_theme') === 'dark');
  const toggle = () => {
    const next = !dark;
    localStorage.setItem('goc_gap_go_theme', next ? 'dark' : 'light');
    setDark(next); window.dispatchEvent(new Event('goc-theme-change'));
  };
  return <>
    <nav className="chat-navbar" aria-label="Điều hướng Messenger">
      <Link to="/" className="chat-rail-logo" aria-label="Về cộng đồng" title="Về cộng đồng"><img src="/images/goc-gap-go-logo.svg" alt="" /></Link>
      <div className="chat-rail-main">
        <Link to="/chat" className="chat-rail-action is-current" aria-label="Tin nhắn" title="Tin nhắn"><MessageCircle size={22} /></Link>
        <Link to="/" className="chat-rail-action" aria-label="Cộng đồng" title="Cộng đồng"><UsersRound size={22} /></Link>
        <button type="button" className="chat-rail-action" onClick={onOpenAiChat} aria-label="Trợ lý AI" title="Trợ lý AI"><Bot size={22} /></button>
        <button type="button" className="chat-rail-action" onClick={() => setSavedOpen(true)} aria-label="Tin nhắn đã lưu" title="Tin nhắn đã lưu"><Bookmark size={22} /></button>
        <button type="button" className="chat-rail-action chat-notification-button" onClick={() => setNotificationsOpen(true)} aria-label={'Thông báo, ' + unread + ' chưa đọc'} title="Thông báo"><Bell size={22} />{unread > 0 && <span className="chat-notification-badge">{unread}</span>}</button>
        {isAdmin && <Link to="/admin" className="chat-rail-action" aria-label="Quản trị"><Shield size={22} /></Link>}
      </div>
      <div className="chat-rail-bottom">
        <button type="button" className="chat-rail-action" onClick={toggle} aria-label={dark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'} title={dark ? 'Giao diện sáng' : 'Giao diện tối'}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
        <button type="button" className="chat-rail-action v2-profile-action" onClick={() => setProfile(true)} aria-label="Hồ sơ của tôi" title="Hồ sơ của tôi"><img src={backendResourceUrl(user?.avatarUrl)} alt="" /></button>
        <button type="button" className="chat-rail-action" onClick={() => { logout(); navigate('/login'); }} aria-label="Đăng xuất" title="Đăng xuất"><LogOut size={19} /></button>
      </div>
    </nav>
    {notificationsOpen && <NotificationsModal onClose={() => setNotificationsOpen(false)} onChanged={refreshNotifications} />}
    {savedOpen && <SavedMessagesModal onClose={() => setSavedOpen(false)} />}
    {profile && <ProfileModal onClose={() => setProfile(false)} />}
  </>;
}
