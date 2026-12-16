import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, Video, VideoOff, Phone, PhoneOff, X, Volume2 } from 'lucide-react';

function Media({ stream, muted, className, onBlocked }) {
  const element = useRef(null);
  useEffect(() => {
    const video = element.current;
    video.srcObject = stream || null;
    if (stream) video.play().catch(() => onBlocked?.());
    return () => { video.srcObject = null; };
  }, [stream, onBlocked]);
  return <video ref={element} autoPlay playsInline muted={muted} className={className} />;
}

export default function CallOverlay({ call, onAccept, onEnd, onToggle, onClose }) {
  const [seconds, setSeconds] = useState(0);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const dialog = useRef(null);
  const blocked = useCallback(() => setSoundBlocked(true), []);
  const incoming = call.phase === 'incoming';
  const ended = call.phase === 'ended';
  const remoteVideo = call.mode === 'video' && call.remoteStream?.getTracks().some(track => track.kind === 'video');
  useEffect(() => {
    if (!call.connectedAt || ended) return;
    const tick = () => setSeconds(Math.floor((Date.now() - call.connectedAt) / 1000));
    tick(); const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [call.connectedAt, ended]);
  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current;
    element.focus();
    const key = event => {
      if (event.key !== 'Tab') return;
      const buttons = [...element.querySelectorAll('button:not(:disabled)')];
      const first = buttons[0], last = buttons.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === element)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === element)) { event.preventDefault(); first?.focus(); }
    };
    element.addEventListener('keydown', key);
    return () => { element.removeEventListener('keydown', key); previous?.focus(); };
  }, []);
  // A quiet synthesized ringtone; browsers may block it until the page has been clicked.
  useEffect(() => {
    if (!incoming) return;
    let context;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      context = new Audio();
      const ring = () => {
        if (context.state !== 'running') return;
        const tone = context.createOscillator(), gain = context.createGain();
        tone.frequency.value = 620; gain.gain.value = 0.025;
        tone.connect(gain); gain.connect(context.destination);
        tone.start(); tone.stop(context.currentTime + .28);
      };
      ring(); const timer = setInterval(ring, 1600);
      return () => { clearInterval(timer); context.close().catch(() => {}); };
    } catch { context?.close().catch(() => {}); }
  }, [incoming]);
  const labels = { incoming: 'Cuộc gọi đến', preparing: 'Đang mở microphone / camera…', outgoing: 'Đang đổ chuông…', connecting: 'Đang kết nối…' };
  const unblockSound = () => {
    dialog.current.querySelectorAll('video').forEach(video => video.play().catch(() => {}));
    setSoundBlocked(false);
  };
  return createPortal(<div className="glass-call-backdrop">
    <section ref={dialog} className={`glass-call-dialog ${call.mode === 'video' ? 'is-video' : ''}`} role="dialog" aria-modal="true" aria-label="Cuộc gọi" tabIndex={-1}>
      <header className="glass-call-header"><span><i /> GÓC GẶP GỠ · {call.mode === 'video' ? 'VIDEO CALL' : 'GỌI THOẠI'}</span>{ended && <button type="button" onClick={onClose} aria-label="Đóng cuộc gọi"><X size={21} /></button>}</header>
      <div className="glass-call-stage">
        {call.mode === 'video' && call.remoteStream && <Media stream={call.remoteStream} className="glass-remote-video" onBlocked={blocked} />}
        {call.mode === 'audio' && <Media stream={call.remoteStream} className="glass-audio-stream" onBlocked={blocked} />}
        <div className={`glass-call-person ${remoteVideo ? 'has-video' : ''}`}>
          <div className={`glass-call-avatar ${incoming || call.phase === 'outgoing' ? 'is-ringing' : ''}`}><img src={call.person.avatarUrl} alt="" /></div>
          <h2>{call.person.name || call.person.fullName || call.person.username}</h2>
          <p role="status">{ended ? call.reason : call.phase === 'connected' ? `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}` : labels[call.phase]}</p>
        </div>
        {call.mode === 'video' && call.localStream && <div className="glass-local-preview"><Media stream={call.localStream} muted className={call.camera ? '' : 'camera-off'} /><span>{call.camera ? 'Bạn' : 'Camera đã tắt'}</span></div>}
      </div>
      {soundBlocked && <button type="button" className="glass-play-sound" onClick={unblockSound}><Volume2 size={17} /> Bật âm thanh cuộc gọi</button>}
      <footer className="glass-call-controls">
        {ended ? <button type="button" className="glass-call-done" onClick={onClose}>Đóng</button> : incoming ? <>
          <button type="button" className="glass-call-action danger" onClick={onEnd}><PhoneOff /><span>Từ chối</span></button>
          {call.mode === 'video' && <button type="button" className="glass-call-action" onClick={() => onAccept(true)}><Mic /><span>Nhận chỉ âm thanh</span></button>}
          <button type="button" className="glass-call-action accept" onClick={() => onAccept(false)}>{call.mode === 'video' ? <Video /> : <Phone />}<span>Nhận cuộc gọi</span></button>
        </> : <>
          <button type="button" className={`glass-call-action ${call.muted ? 'is-off' : ''}`} disabled={!call.localStream} onClick={() => onToggle('audio')} aria-pressed={call.muted}>{call.muted ? <MicOff /> : <Mic />}<span>{call.muted ? 'Bật mic' : 'Tắt mic'}</span></button>
          {call.mode === 'video' && <button type="button" className={`glass-call-action ${!call.camera ? 'is-off' : ''}`} disabled={!call.localStream?.getTracks().some(track => track.kind === 'video')} onClick={() => onToggle('video')} aria-pressed={!call.camera}>{call.camera ? <Video /> : <VideoOff />}<span>{call.camera ? 'Tắt camera' : 'Bật camera'}</span></button>}
          <button type="button" className="glass-call-action danger" onClick={onEnd}><PhoneOff /><span>Kết thúc</span></button>
        </>}
      </footer>
    </section>
  </div>, document.body);
}
