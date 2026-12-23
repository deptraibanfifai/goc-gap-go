import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { wsService } from '../services/websocket';
import { useAuth } from './AuthContext';

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { user, applyProfile } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [onlineUserIds, setOnlineUserIds] = useState(new Set());
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const [notes, setNotes] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [mutedConversationIds, setMutedConversationIds] = useState(new Set());
  const mutedRef = React.useRef(new Set());
  const refreshNotifications = useCallback(async () => {
    const { data } = await api.get('/notifications');
    setNotifications(data);
  }, [user?.id]);
  const refreshMutedConversations = useCallback(async () => {
    const { data } = await api.get('/conversation-preferences/muted');
    mutedRef.current = new Set(data);
    setMutedConversationIds(new Set(data));
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const load = () => {
      refreshNotifications().catch(() => {});
      refreshMutedConversations().catch(() => {});
    };
    load();
    const interval = setInterval(load, 30000);
    const off = wsService.onConnectionChange(connected => { if (connected) load(); });
    const subscription = wsService.subscribe('/user/queue/notifications', notification => {
      setNotifications(previous => [notification, ...previous.filter(item => item.id !== notification.id)].slice(0, 50));
      if (!mutedRef.current.has(notification.conversationId) && document.visibilityState !== 'visible'
          && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification(notification.title, { body: notification.body }); } catch { /* The inbox remains available. */ }
      }
    });
    return () => { clearInterval(interval); off(); subscription.unsubscribe(); };
  }, [user?.id, refreshNotifications, refreshMutedConversations]);
  const [savedMessageIds, setSavedMessageIds] = useState(new Set());
  const [savedMessagesReady, setSavedMessagesReady] = useState(false);
  const [savedMessagesError, setSavedMessagesError] = useState('');
  const activeIdRef = React.useRef(null);
  const conversationsRef = React.useRef([]);
  activeIdRef.current = activeConversation?.id;
  conversationsRef.current = conversations;

  useEffect(() => {
    let active = true;
    setSavedMessageIds(new Set());
    setSavedMessagesReady(false);
    setSavedMessagesError('');
    const id = activeConversation?.id;
    if (Number.isSafeInteger(id)) {
      api.get('/messages/saved/ids', { params: { conversationId: id } }).then(({ data }) => {
        if (active) {
          setSavedMessageIds(new Set(data));
          setSavedMessagesReady(true);
        }
      }).catch(() => {
        if (active) setSavedMessagesError('Chưa tải được trạng thái lưu tin nhắn. Hãy mở lại cuộc trò chuyện để thử lại.');
      });
    }
    return () => { active = false; };
  }, [activeConversation?.id, user?.id]);

  const setMessageSaved = async (messageId, saved) => {
    const conversationId = activeIdRef.current;
    if (saved) await api.put(`/messages/saved/${messageId}`);
    else await api.delete(`/messages/saved/${messageId}`);
    if (activeIdRef.current !== conversationId) return;
    setSavedMessageIds(previous => {
      const next = new Set(previous);
      if (saved) next.add(messageId);
      else next.delete(messageId);
      return next;
    });
  };

  // Tải danh sách conversations của user
  const fetchConversations = useCallback(async () => {
    if (!user) return;
    try {
      const [convRes, friendsRes] = await Promise.all([
        api.get('/conversations'),
        api.get('/friends').catch(() => ({ data: [] }))
      ]);
      const convList = convRes.data || [];
      const acceptedFriends = (friendsRes.data || []).filter(item => item.status === 'ACCEPTED');

      // Tự động tạo conversation stub cho những bạn bè chưa có cuộc trò chuyện
      // để họ luôn hiển thị ngay trong danh sách nhắn tin như Messenger
      const existingPartnerIds = new Set(
        convList
          .filter(c => c.type === 'DIRECT')
          .flatMap(c => c.members || [])
          .filter(m => m.id !== user.id)
          .map(m => m.id)
      );

      const friendStubs = acceptedFriends
        .filter(f => !existingPartnerIds.has(f.userId))
        .map(f => ({
          id: `direct-user-${f.userId}`,
          type: 'DIRECT',
          title: f.fullName,
          unreadCount: 0,
          themeColor: '#c65a20',
          createdAt: null,
          lastMessage: null,
          targetUserId: f.userId,
          isFriendStub: true,
          members: [
            { id: user.id, fullName: user.fullName, username: user.username, avatarUrl: user.avatarUrl },
            { id: f.userId, fullName: f.fullName, username: f.username, avatarUrl: f.avatarUrl }
          ]
        }));

      const mergedList = [...convList, ...friendStubs];
      setConversations(mergedList);
      setActiveConversation(previous => {
        if (!previous) return mergedList[0] || null;
        return mergedList.find(conversation => String(conversation.id) === String(previous.id)) || previous;
      });
    } catch (err) {
      console.error('Lỗi khi tải danh sách cuộc trò chuyện:', err);
    }
  }, [user]);

  // Lắng nghe sự kiện Online/Offline
  useEffect(() => {
    if (!user) return;

    fetchConversations();

    const sub = wsService.subscribeToPresence((event) => {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (event.online) {
          next.add(event.userId);
        } else {
          next.delete(event.userId);
        }
        return next;
      });
    });

    const messageEvents = wsService.subscribe('/user/queue/chat-events', (message) => {
      if (message.senderId === user.id) return;
      const conversationId = message.conversationId;
      const visibleChat = activeIdRef.current === conversationId && document.visibilityState === 'visible';
      setConversations((prev) => prev.map((conv) => conv.id === conversationId
        ? { ...conv, lastMessage: message, unreadCount: visibleChat ? 0 : (conv.unreadCount || 0) + 1 }
        : conv));
      if (!conversationsRef.current.some((conv) => conv.id === conversationId)) fetchConversations();
      if (!visibleChat && !mutedRef.current.has(conversationId) && 'Notification' in window && Notification.permission === 'granted') {
        const conv = conversationsRef.current.find((c) => c.id === conversationId);
        const other = conv?.members?.find((m) => m.id !== user.id);
        try {
          new Notification(conv?.type === 'GROUP' ? conv.title : other?.fullName || message.senderName || 'Tin nhắn mới', {
            body: ['TEXT', 'AI'].includes(message.messageType) ? message.content.slice(0, 120) : message.messageType === 'AUDIO' ? 'Có tin nhắn thoại mới' : 'Có ảnh hoặc tệp mới',
          });
        } catch (error) { console.debug('Trình duyệt không hiển thị được thông báo', error); }
      }
    });
    const readEvents = wsService.subscribe('/user/queue/read', ({ conversationId }) => {
      setConversations((prev) => prev.map((conv) => conv.id === conversationId
        ? { ...conv, unreadCount: 0 } : conv));
    });

    const nicknameEvents = wsService.subscribe('/user/queue/conversation-nicknames', ({ conversationId, memberId, nickname }) => {
      const apply = conv => conv && String(conv.id) === String(conversationId)
        ? { ...conv, members: conv.members?.map(member => String(member.id) === String(memberId)
          ? { ...member, nickname: nickname || null } : member) } : conv;
      setConversations(previous => previous.map(apply));
      setActiveConversation(apply);
    });

    const profileEvents = wsService.subscribe('/topic/profiles', (profile) => {
      applyProfile(profile);
      const updateMembers = conv => conv ? { ...conv, members: conv.members?.map(member => member.id === profile.id ? { ...member, ...profile } : member) } : conv;
      setConversations(previous => previous.map(updateMembers));
      setActiveConversation(updateMembers);
      setMessages(previous => previous.map(message => message.senderId === profile.id
        ? { ...message, senderName: profile.fullName, senderAvatar: profile.avatarUrl } : message));
      setNotes(previous => [...previous.filter(note => note.id !== profile.id), ...(profile.statusText ? [profile] : [])]);
    });
    let active = true;
    const loadNotes = () => api.get('/users/notes').then(({ data }) => { if (active) setNotes(data); })
      .catch(error => console.error('Không tải được ghi chú:', error));
    loadNotes();
    const noteExpiry = window.setInterval(loadNotes, 60000);
    const offConnection = wsService.onConnectionChange((connected) => {
      if (!connected) { setOnlineUserIds(new Set()); setTypingUsers({}); return; }
      fetchConversations();
      loadNotes();
      api.get('/users/online').then(({ data }) => {
        if (active) setOnlineUserIds(new Set(data));
      }).catch((error) => console.error('Không tải được trạng thái trực tuyến:', error));
    });

    return () => {
      active = false;
      offConnection();
      if (sub) sub.unsubscribe();
      messageEvents.unsubscribe();
      readEvents.unsubscribe();
      nicknameEvents.unsubscribe();
      profileEvents.unsubscribe();
      window.clearInterval(noteExpiry);
    };
  }, [user?.id, fetchConversations, applyProfile]);

  const markActiveRead = useCallback(() => {
    if (!activeIdRef.current || document.visibilityState !== 'visible') return;
    api.put(`/messages/read/${activeIdRef.current}`).then(() => {
      setConversations((prev) => prev.map((conv) => conv.id === activeIdRef.current
        ? { ...conv, unreadCount: 0 } : conv));
    }).catch(console.error);
  }, []);

  useEffect(() => {
    document.addEventListener('visibilitychange', markActiveRead);
    return () => document.removeEventListener('visibilitychange', markActiveRead);
  }, [markActiveRead]);

  // Tải lịch sử tin nhắn khi đổi activeConversation & Subscribe WebSocket topic
  useEffect(() => {
    if (!activeConversation || !user) return;

    // Nếu là friend stub chưa có conversation trên server
    if (activeConversation.isFriendStub) {
      setMessages([]);
      setLoadingMessages(false);
      setTypingUsers({});
      return;
    }

    let isMounted = true;
    setLoadingMessages(true);
    setMessages([]);
    setTypingUsers({});

    api.get(`/messages?conversationId=${activeConversation.id}&page=0&size=50`)
      .then((res) => {
        if (isMounted) {
          // Tin nhắn trả về giảm dần theo thời gian, đảo lại để hiển thị từ cũ -> mới
          setMessages(res.data.reverse());
        }
      })
      .catch((err) => console.error('Lỗi khi tải tin nhắn:', err))
      .finally(() => {
        if (isMounted) setLoadingMessages(false);
      });

    // Lắng nghe tin nhắn realtime đến phòng này
    const sub = wsService.subscribeToConversation(activeConversation.id, (newMsg) => {
      if (newMsg.senderId !== user.id && !newMsg.readAt && !newMsg.deleted) markActiveRead();
      setTypingUsers(previous => {
        const next = { ...previous }; delete next[newMsg.senderId]; return next;
      });
      setMessages((prev) => prev.some(m => m.id === newMsg.id)
        ? prev.map(m => m.id === newMsg.id ? newMsg : m) : [...prev, newMsg]);
      // Cập nhật lastMessage cho conversation list
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConversation.id ? { ...c, lastMessage: newMsg } : c))
      );
    });

    const settingsSub = wsService.subscribe(`/topic/conversation-settings/${activeConversation.id}`, ({ wallpaperUrl }) => {
      const apply = conv => conv && conv.id === activeConversation.id ? { ...conv, wallpaperUrl: wallpaperUrl || null } : conv;
      setActiveConversation(apply);
      setConversations(previous => previous.map(apply));
    });

    const typingSub = wsService.subscribe(`/topic/typing/${activeConversation.id}`, (event) => {
      if (String(event.userId) === String(user.id)) return;
      if (event.conversationId != null && String(event.conversationId) !== String(activeConversation.id)) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (event.typing) next[event.userId] = { name: event.name || 'Người dùng', expires: Date.now() + 4500 };
        else delete next[event.userId];
        return next;
      });
    });

    const typingExpiry = window.setInterval(() => {
      setTypingUsers((prev) => Object.fromEntries(Object.entries(prev).filter(([, value]) => value.expires > Date.now())));
    }, 1000);

    markActiveRead();

    return () => {
      isMounted = false;
      if (sub) sub.unsubscribe();
      settingsSub.unsubscribe();
      typingSub.unsubscribe();
      window.clearInterval(typingExpiry);
    };
  }, [activeConversation?.id, user?.id, markActiveRead]);

  const ensureConversation = async conversation => {
    if (!conversation) throw new Error('Chưa chọn cuộc trò chuyện');
    if (!conversation.isFriendStub) return conversation;
    const partner = conversation.members?.find(member => member.id !== user.id);
    const { data } = await api.post(`/conversations/direct/${partner.id}`);
    setConversations(previous => [data, ...previous.filter(item => item.id !== conversation.id && item.id !== data.id)]);
    if (activeIdRef.current === conversation.id) setActiveConversation(data);
    return data;
  };

  const forwardMessage = async (id, target) => {
    const destination = await ensureConversation(target);
    return api.post(`/messages/${id}/forward`, { conversationId: destination.id });
  };

  const uploadVoice = async file => {
    const conversation = await ensureConversation(activeConversation);
    const form = new FormData();
    form.append('file', file);
    return api.post(`/files/${conversation.id}/voice`, form, { headers: { 'Content-Type': undefined } });
  };

  // Gửi tin nhắn
  const sendMessage = async (content, type = 'TEXT', replyToId = null) => {
    if (!activeConversation || !user || !content.trim()) return false;

    let convId = activeConversation.id;

    // Nếu đây là friend stub chưa được lưu trong bảng conversation
    if (activeConversation.isFriendStub) {
      try {
        convId = (await ensureConversation(activeConversation)).id;
      } catch (err) {
        console.error('Không khởi tạo được cuộc trò chuyện:', err);
        return false;
      }
    }

    return wsService.sendMessage(convId, content.trim(), type, replyToId);
  };

  const sendTyping = useCallback((typing, conversationId = activeIdRef.current) =>
    wsService.sendTyping(conversationId, typing), []);

  const saveNote = async (text) => {
    const { data } = text.trim() ? await api.put('/users/me/note', { text }) : await api.delete('/users/me/note');
    applyProfile(data);
    setNotes(previous => [...previous.filter(note => note.id !== data.id), ...(data.statusText ? [data] : [])]);
  };
  const reactMessage = async (id, emoji) => emoji
    ? api.put(`/messages/${id}/reaction`, { emoji })
    : api.delete(`/messages/${id}/reaction`);

  const uploadFile = async (file) => {
    if (!activeConversation) return;
    const conversation = await ensureConversation(activeConversation);
    const form = new FormData();
    form.append('file', file);
    return api.post(`/files/${conversation.id}`, form, { headers: { 'Content-Type': undefined } });
  };

  const postAlbum = async (files, caption) => {
    if (!activeConversation || !user || !files.length) return;
    let convId = activeConversation.id;
    if (activeConversation.isFriendStub) {
      convId = (await ensureConversation(activeConversation)).id;
    }
    const localId = `local-${crypto.randomUUID()}`;
    const images = files.map(file => URL.createObjectURL(file));
    const preview = {
      id: localId,
      pending: true,
      conversationId: convId,
      senderId: user.id,
      senderName: user.fullName,
      senderAvatar: user.avatarUrl,
      messageType: 'IMAGE',
      content: '',
      albumPreview: { caption: caption.trim(), images },
      createdAt: new Date().toISOString(),
    };
    const stillHere = () => String(activeIdRef.current) === String(convId);
    if (stillHere()) setMessages(prev => [...prev, preview]);
    setConversations(prev => prev.map(c => c.id === convId ? { ...c, lastMessage: preview } : c));
    const form = new FormData();
    files.forEach(file => form.append('files', file));
    form.append('caption', caption.trim());
    try {
      const { data } = await api.post(`/files/${convId}/album`, form, { headers: { 'Content-Type': undefined } });
      if (stillHere()) setMessages(prev => {
        const rest = prev.filter(m => m.id !== localId);
        return rest.some(m => m.id === data.id) ? rest : [...rest, data];
      });
      return data;
    } catch (error) {
      if (stillHere()) setMessages(prev => prev.filter(m => m.id !== localId));
      throw error;
    } finally {
      requestAnimationFrame(() => images.forEach(url => URL.revokeObjectURL(url)));
    }
  };

  const editMessage = (id, content) => api.put(`/messages/${id}`, { content });
  const deleteMessage = (id) => api.delete(`/messages/${id}`);

  const updateNickname = async (memberId, nickname) => {
    if (!activeConversation) return;
    const id = activeConversation.id;
    const { data } = await api.put(`/conversations/${id}/members/${memberId}/nickname`, { nickname });
    setConversations(previous => previous.map(conv => conv.id === id ? { ...conv, members: data.members } : conv));
    setActiveConversation(previous => previous?.id === id ? { ...previous, members: data.members } : previous);
  };

  const manageGroup = async (action, value) => {
    if (!activeConversation || activeConversation.type !== 'GROUP') return;
    const id = activeConversation.id;
    const paths = {
      title: () => api.put(`/conversations/${id}/title`, { title: value }),
      add: () => api.post(`/conversations/${id}/members/${value}`),
      remove: () => api.delete(`/conversations/${id}/members/${value}`),
      owner: () => api.put(`/conversations/${id}/owner/${value}`),
    };
    const { data } = await paths[action]();
    setActiveConversation(data);
    setConversations(prev => prev.map(conv => conv.id === id ? data : conv));
  };

  const syncWallpaper = (conversationId, wallpaperUrl) => {
    const nextUrl = wallpaperUrl || null;
    setActiveConversation((prev) => (prev?.id === conversationId ? { ...prev, wallpaperUrl: nextUrl } : prev));
    setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, wallpaperUrl: nextUrl } : c)));
  };

  // Đổi màu theme
  const updateTheme = async (newColor) => {
    if (!activeConversation) return;
    try {
      await api.put(`/conversations/${activeConversation.id}/theme`, { themeColor: newColor });
      setActiveConversation((prev) => ({ ...prev, themeColor: newColor }));
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConversation.id ? { ...c, themeColor: newColor } : c))
      );
    } catch (err) {
      console.error('Lỗi khi đổi màu theme:', err);
      throw err;
    }
  };

  // Mở hoặc tạo đoạn chat 1-1 với user khác
  const startDirectChat = async (targetUserId) => {
    try {
      const res = await api.post(`/conversations/direct/${targetUserId}`);
      const conv = res.data;
      setConversations((prev) => {
        if (!prev.find((c) => c.id === conv.id)) {
          return [conv, ...prev];
        }
        return prev;
      });
      setActiveConversation(conv);
    } catch (err) {
      console.error('Lỗi khi mở đoạn chat:', err);
      throw err;
    }
  };

  // Tạo nhóm mới
  const createGroup = async (title, memberIds) => {
    try {
      const res = await api.post('/conversations/group', { title, memberIds });
      const newGroup = res.data;
      setConversations((prev) => [newGroup, ...prev]);
      setActiveConversation(newGroup);
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Tạo nhóm thất bại' };
    }
  };

  return (
    <ChatContext.Provider
      value={{
        notifications,
        refreshNotifications,
        mutedConversationIds,
        refreshMutedConversations,
        forwardMessage,
        uploadVoice,
        savedMessageIds,
        savedMessagesReady,
        savedMessagesError,
        setMessageSaved,
        conversations,
        activeConversation,
        setActiveConversation,
        messages,
        loadingMessages,
        sendMessage,
        sendTyping,
        typingUsers,
        notes,
        saveNote,
        reactMessage,
        uploadFile,
        postAlbum,
        editMessage,
        deleteMessage,
        updateNickname,
        manageGroup,
        updateTheme,
        syncWallpaper,
        startDirectChat,
        createGroup,
        onlineUserIds,
        fetchConversations,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => useContext(ChatContext);
