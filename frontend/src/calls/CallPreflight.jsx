import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Mic, Video, X } from 'lucide-react';
import { wsService } from '../services/websocket';
import api from '../services/api';

export default function CallPreflight({ onClose }) {
  const [socket, setSocket] = useState(wsService.connected);
  const [server, setServer] = useState('Đang kiểm tra dịch vụ gọi…');
  const [stream, setStream] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const current = useRef(null), request = useRef(0), video = useRef(null);
  useEffect(() => {
    let active = true;
    const off = wsService.onConnectionChange(setSocket);
    api.get('/calls/ice', { timeout: 8000 }).then(({ data }) => {
      if (active) setServer(Array.isArray(data) ? 'Dịch vụ gọi đã sẵn sàng.' : 'Dịch vụ gọi chưa sẵn sàng.');
    }).catch(() => { if (active) setServer('Chưa kết nối được dịch vụ gọi. Hãy thử lại sau.'); });
    return () => { active = false; off(); request.current++; current.current?.getTracks().forEach(track => track.stop()); };
  }, []);
  useEffect(() => { if (video.current) video.current.srcObject = stream; }, [stream]);
  const stop = () => { request.current++; current.current?.getTracks().forEach(track => track.stop()); current.current = null; setStream(null); setBusy(false); };
  const test = async wantVideo => {
    stop(); const version = ++request.current;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { setMessage('Hãy dùng trình duyệt hỗ trợ camera và mic trên trang HTTPS.'); return; }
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
  const ok = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  return <section className="v2-preflight" aria-label="Kiểm tra cuộc gọi">
    <header><strong>Kiểm tra cuộc gọi</strong><button type="button" onClick={onClose} aria-label="Đóng kiểm tra cuộc gọi"><X size={17} /></button></header>
    <div className="v2-checks">
      <p>{ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{ok ? 'Trình duyệt hỗ trợ camera và mic' : 'Hãy mở trang qua HTTPS để dùng camera và mic'}</p>
      <p>{socket ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{socket ? 'Đã kết nối với máy chủ' : 'Đang chờ kết nối với máy chủ'}</p>
      <p role="status">{server}</p>
    </div>
    <p className="v2-test-tip">Khi nhận cuộc gọi video, chọn “Chỉ thoại” để giữ camera tắt. Khi bật camera, bạn có thể chọn màu trong “Bộ lọc”.</p>
    <div className="v2-device-buttons"><button type="button" disabled={busy} onClick={() => test(false)}><Mic size={15} /> Thử microphone</button><button type="button" disabled={busy} onClick={() => test(true)}><Video size={15} /> Thử camera</button>{(stream || busy) && <button type="button" onClick={stop}>Dừng thử</button>}</div>
    {stream && stream.getTracks().some(track => track.kind === 'video') && <video ref={video} autoPlay playsInline muted />}
    {message && <p role="status">{message}</p>}
  </section>;
}
