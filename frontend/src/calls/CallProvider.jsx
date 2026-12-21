import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { wsService } from '../services/websocket';
import api from '../services/api';
import { API_BASE_URL } from '../services/backendConfig';
import { CallEngine } from './CallEngine';
import CallOverlay from './CallOverlay';
import { callOriginIssue } from '../utils/originReadiness';

const CallContext = createContext(null);
export const useCall = () => useContext(CallContext);

export default function CallProvider({ children }) {
  const { user } = useAuth();
  const [call, setCall] = useState(null);
  const [notice, setNotice] = useState('');
  const engine = useMemo(() => new CallEngine({
    clientId: globalThis.crypto?.randomUUID?.() || `tab-${Date.now()}-${Math.random()}`,
    uuid: () => crypto.randomUUID(),
    signal: request => api.post('/calls/signal', request, { timeout: 12000 }),
    ice: async () => (await api.get('/calls/ice', { timeout: 10000 })).data,
    media: constraints => navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia(constraints)
      : Promise.reject(new Error('Camera/microphone cần localhost hoặc HTTPS.')),
    peer: config => new RTCPeerConnection(config),
    stream: () => new MediaStream(),
    changed: setCall,
  }), [user?.id]);

  useEffect(() => {
    setCall(null);
    if (!user || user.role === 'ROLE_ADMIN') return;
    const subscription = wsService.subscribe('/user/queue/calls', event => {
      console.info('[CALL SIGNAL]', event?.type, event?.callId);
      engine.receive(event);
    });
    const off = wsService.onConnectionChange(connected => {
      if (!connected && engine.current) engine.end('Mất kết nối máy chủ. Hãy gọi lại.');
    });
    const leave = () => {
      const current = engine.current;
      if (current?.invited) {
        const token = localStorage.getItem('smart_messenger_token');
        fetch(`${API_BASE_URL}/calls/signal`, { method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ callId: current.id, conversationId: current.conversationId,
            clientId: engine.clientId, type: 'end', data: {} }),
        }).catch(() => {});
      }
      // The keepalive request above already signals the remote participant.
      engine.finish('Cuộc gọi đã kết thúc.');
    };
    window.addEventListener('pagehide', leave);
    return () => { subscription.unsubscribe(); off(); window.removeEventListener('pagehide', leave); engine.dispose(); };
  }, [user?.id, user?.role, engine]);

  const startCall = async (conversation, mode) => {
    setNotice('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      setNotice(callOriginIssue(window.location, window.isSecureContext) || 'Trình duyệt chưa hỗ trợ camera/microphone hoặc WebRTC.');
      return;
    }
    if (!wsService.connected) { setNotice('Chưa kết nối máy chủ. Hãy đợi rồi gọi lại.'); return; }
    if (conversation?.type !== 'DIRECT') { setNotice('Hiện hỗ trợ gọi riêng giữa hai người.'); return; }
    const person = conversation.members?.find(member => member.id !== user.id);
    if (!person) return;
    try {
      // Accepted friends can appear in the inbox as local stubs until a chat exists.
      // Calls need a persisted numeric conversation ID for the backend signal DTO.
      const hasPersistedId = Number.isSafeInteger(Number(conversation.id)) && Number(conversation.id) > 0;
      const callConversation = hasPersistedId
        ? conversation
        : (await api.post(`/conversations/direct/${conversation.targetUserId || person.id}`)).data;
      await engine.start(callConversation, { ...person, name: person.nickname || person.fullName }, mode);
    }
    catch (error) { setNotice(engine.message(error)); }
  };

  return <CallContext.Provider value={{ startCall, calling: !!call && call.phase !== 'ended' }}>
    {children}
    {notice && <div className="glass-call-notice" role="alert"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Đóng thông báo">×</button></div>}
    {call && <CallOverlay key={call.id} call={call} onAccept={audioOnly => engine.accept({ audioOnly })} onEnd={() => engine.end()}
      onFilter={(id, strength) => engine.setFilter(id, strength)}
      onToggle={kind => engine.toggle(kind)} onClose={() => setCall(null)} />}
  </CallContext.Provider>;
}
