import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useChat } from '../context/ChatContext';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';
import NewGroupModal from '../components/NewGroupModal';
import AiChatModal from '../components/AiChatModal';
import './ChatGlass.css';
import './DirectLayout.css';

export default function ChatPage() {
  const { conversations, activeConversation, setActiveConversation } = useChat();
  const { search } = useLocation();
  const requestedId = new URLSearchParams(search).get('conversation');
  const handledRequest = useRef(null);
  useEffect(() => {
    if (!requestedId) { handledRequest.current = null; return; }
    if (handledRequest.current === requestedId) return;
    const selected = conversations.find(item => String(item.id) === requestedId);
    if (selected) { setActiveConversation(selected); handledRequest.current = requestedId; }
  }, [requestedId, conversations, setActiveConversation]);
  const [mobileInbox, setMobileInbox] = useState(!requestedId);
  useEffect(() => {
    const viewport = window.visualViewport;
    const sync = () => document.documentElement.style.setProperty('--messenger-viewport-height', `${viewport?.height || window.innerHeight}px`);
    sync(); viewport?.addEventListener('resize', sync);
    return () => { viewport?.removeEventListener('resize', sync); document.documentElement.style.removeProperty('--messenger-viewport-height'); };
  }, []);
  const previousConversation = useRef(null);
  useEffect(() => {
    if (activeConversation?.id && (previousConversation.current || requestedId)) setMobileInbox(false);
    previousConversation.current = activeConversation?.id;
  }, [activeConversation?.id, requestedId]);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showAiChat, setShowAiChat] = useState(false);

  return (
    <div className={`messenger-glass messenger-v2 flex h-screen overflow-hidden ${mobileInbox || !activeConversation ? 'v2-show-inbox' : ''}`}>
      {/* Top Navbar */}
      <Navbar onOpenAiChat={() => setShowAiChat(true)} />

      {/* Main Body: Sidebar + Chat Window */}
      <div className="messenger-layout flex flex-1 min-w-0 min-h-0 overflow-hidden">
        <Sidebar onSelectConversation={() => setMobileInbox(false)} onOpenNewGroup={() => setShowNewGroup(true)} />
        <ChatWindow onBack={() => setMobileInbox(true)} />
      </div>

      {/* Modals */}
      {showNewGroup && <NewGroupModal onClose={() => setShowNewGroup(false)} />}
      {showAiChat && <AiChatModal onClose={() => setShowAiChat(false)} />}
    </div>
  );
}
