import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Mic, Video, X } from 'lucide-react';
import { wsService } from '../services/websocket';
import api from '../services/api';

export default function CallPreflight({ onClose }) {
  const [socket, setSocket] = useState(wsService.connected);
  const [server, setServer] = useState('Đang kiểm tra backend…');
  const [stream, setStream] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const current = useRef(null), request = useRef(0), video = useRef(null);
  useEffect(() => {
    let active = true;
    const off = wsService.onConnectionChange(setSocket);
    api.get('/calls/ice', { timeout: 8000 }).then(({ data }) => {
      if (active) setServer(Array.isArray(data) ? 'Backend gọi điện đã sẵn sàng.' : 'Backend trả cấu hình gọi điện không hợp lệ.');
    }).catch(error => { if (active) setServer(error.response?.status === 404
      ? 'Backend chưa có API gọi điện. Áp dụng patch và chạy lại backend.'
      : error.response?.data?.message || 'Chưa kết nối được API gọi điện. Kiểm tra backend/proxy.'); });
    return () => { active = false; off(); request.current++; current.current?.getTracks().forEach(track => track.stop()); };
  }, []);
  useEffect(() => { if (video.current) video.current.srcObject = stream; }, [stream]);
  const stop = () => { request.current++; current.current?.getTracks().forEach(track => track.stop()); current.current = null; setStream(null); setBusy(false); };
  const test = async wantVideo => {
    stop(); const version = ++request.current;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { setMessage('Hãy mở http://localhost:5174 trên máy này để thử mic/camera.'); return; }
    setBusy(true); setMessage('');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true, video: wantVideo });
      if (version !== request.current) { media.getTracks().forEach(track => track.stop()); return; }
      current.current = media; setStream(media);
      setMessage(wantVideo ? 'Đã mở camera và microphone. Đây là xem thử trên máy, chưa gửi cho người khác.' : 'Đã mở microphone. Chưa gửi âm thanh cho người khác.');
    } catch (error) {
      if (version === request.current) setMessage(error.name === 'NotAllowedError' ? 'Trình duyệt chưa được cấp quyền mic/camera.' : error.name === 'NotReadableError' ? 'Thiết bị đang bị ứng dụng khác giữ. Thử chỉ microphone hoặc đóng ứng dụng đang dùng camera.' : 'Không mở được thiết bị. Kiểm tra kết nối camera/mic.');
    } finally { if (version === request.current) setBusy(false); }
  };
  const ok = window.isSecureContext;
  return <section className="v2-preflight" aria-label="Kiểm tra cuộc gọi">
    <header><strong>Kiểm tra cuộc gọi</strong><button type="button" onClick={onClose} aria-label="Đóng kiểm tra cuộc gọi"><X size={17} /></button></header>
    <div className="v2-checks"><p>{ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}<span>{ok ? 'Địa chỉ cho phép sử dụng thiết bị' : 'Địa chỉ hiện tại chưa cho phép camera/mic'}<small>{window.location.origin}</small></span></p>
      <p>{socket ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}<span>{socket ? 'WebSocket đã kết nối' : 'WebSocket chưa kết nối'}</span></p><p><span>{server}</span></p></div>
    {!ok && <p>Mở <a href="http://localhost:5174">localhost:5174</a> trên máy này. Không cần dùng IP LAN để thử hai tài khoản trên cùng máy.</p>}
    <p className="v2-test-tip">Thử một máy: dùng Chrome + Edge với hai tài khoản đã kết bạn. Nếu webcam bận, chọn Nhận chỉ âm thanh ở trình duyệt nhận. Dùng tai nghe để tránh tiếng vọng.</p>
    <div className="v2-device-buttons"><button type="button" disabled={busy} onClick={() => test(false)}><Mic size={15} /> Thử microphone</button><button type="button" disabled={busy} onClick={() => test(true)}><Video size={15} /> Thử camera</button>{(stream || busy) && <button type="button" onClick={stop}>Dừng thử</button>}</div>
    {stream && stream.getTracks().some(track => track.kind === 'video') && <video ref={video} autoPlay playsInline muted />}
    {message && <p role="status">{message}</p>}
  </section>;
}
