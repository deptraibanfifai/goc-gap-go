import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Send, RotateCcw } from 'lucide-react';
import ModalDialog from './ModalDialog';
import { voiceMimeType } from '../utils/voiceRecording';
import './ChatTools.css';

export default function VoiceRecorderModal({ onClose, onSend }) {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [blob, setBlob] = useState(null);
  const [url, setUrl] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const current = useRef(null);
  const stream = useRef(null);
  const mounted = useRef(true);
  const request = useRef(0);
  const timer = useRef(null);
  const limit = useRef(null);

  const release = () => {
    clearInterval(timer.current);
    clearTimeout(limit.current);
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current++;
      if (current.current?.state === 'recording') current.current.stop();
      release();
    };
  }, []);
  useEffect(() => {
    if (!blob) { setUrl(''); return; }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !voiceMimeType()) {
      setError('Trình duyệt cần hỗ trợ ghi âm và được mở qua HTTPS hoặc localhost.');
      return;
    }
    const attempt = ++request.current;
    setBusy(true);
    setError('');
    setBlob(null);
    setSeconds(0);
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || request.current !== attempt) {
        media.getTracks().forEach(track => track.stop());
        return;
      }
      stream.current = media;
      const recorder = new MediaRecorder(media, { mimeType: voiceMimeType(), audioBitsPerSecond: 64000 });
      current.current = recorder;
      const chunks = [];
      let bytes = 0;
      let failed = false;
      recorder.ondataavailable = event => {
        if (!event.data.size) return;
        chunks.push(event.data);
        bytes += event.data.size;
        if (bytes > 8 * 1024 * 1024) {
          failed = true;
          if (mounted.current) setError('Ghi âm vượt quá 8 MB. Hãy ghi lại đoạn ngắn hơn.');
          if (recorder.state === 'recording') recorder.stop();
        }
      };
      recorder.onerror = () => {
        failed = true;
        if (mounted.current) setError('Microphone bị gián đoạn. Hãy thử ghi lại.');
        if (recorder.state === 'recording') recorder.stop();
        release();
      };
      recorder.onstop = () => {
        release();
        if (!mounted.current) return;
        setRecording(false);
        if (!failed && bytes) setBlob(new Blob(chunks, { type: recorder.mimeType }));
        else if (!failed) setError('Chưa thu được âm thanh. Hãy thử lại.');
      };
      const started = Date.now();
      recorder.start(1000);
      setRecording(true);
      timer.current = setInterval(() => {
        if (mounted.current) setSeconds(Math.min(120, Math.floor((Date.now() - started) / 1000)));
      }, 500);
      limit.current = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 120000);
    } catch (failure) {
      release();
      if (mounted.current) setError(failure.name === 'NotAllowedError'
        ? 'Hãy cấp quyền microphone cho trang rồi thử lại.' : 'Không mở được microphone. Kiểm tra thiết bị rồi thử lại.');
    } finally { if (mounted.current) setBusy(false); }
  };

  const send = async () => {
    if (!blob) return;
    setBusy(true);
    setError('');
    const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
    try {
      await onSend(new File([blob], 'voice.' + extension, { type: blob.type }));
      onClose();
    } catch (failure) {
      if (mounted.current) setError(failure.response?.data?.message || 'Chưa gửi được ghi âm. Bạn có thể thử gửi lại.');
    } finally { if (mounted.current) setBusy(false); }
  };

  return <ModalDialog title="Tin nhắn thoại" onClose={onClose}>
    <div className="chat-tool-form">
      <p className="profile-hint">Ghi âm tối đa 2 phút. Bạn có thể nghe lại trước khi gửi.</p>
      <div className="voice-status" aria-live="polite"><Mic size={30} /><span>{recording ? 'Đang ghi âm' : blob ? 'Đã ghi xong' : 'Sẵn sàng ghi âm'}</span>
        <strong>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</strong></div>
      {url && <audio className="chat-voice-player" src={url} controls preload="metadata" aria-label="Nghe lại ghi âm" />}
      {error && <p className="chat-tool-error" role="alert">{error}</p>}
      <div className="chat-tool-actions">
        {recording ? <button type="button" onClick={() => { if (current.current?.state === 'recording') current.current.stop(); }}><Square size={18} /> Dừng ghi</button>
          : <button type="button" disabled={busy} onClick={start}>{blob ? <RotateCcw size={18} /> : <Mic size={18} />}{blob ? 'Ghi lại' : 'Bắt đầu ghi âm'}</button>}
        <button type="button" className="chat-tool-primary" disabled={!blob || busy || recording} onClick={send}><Send size={18} />{busy ? 'Đang xử lý…' : 'Gửi ghi âm'}</button>
      </div>
    </div>
  </ModalDialog>;
}
