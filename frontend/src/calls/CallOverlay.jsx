import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight, Maximize2, Mic, MicOff, Minimize2, Phone, PhoneOff,
  Sparkles, Video, VideoOff, Volume2, VolumeX, X,
} from 'lucide-react';
import { BACKEND_ORIGIN } from '../services/backendConfig';
import FilterTray from './FilterTray';
import './CallOverlay.css';

const labels = {
  incoming: 'Đang gọi cho bạn…',
  preparing: 'Đang mở thiết bị…',
  outgoing: 'Đang đổ chuông…',
  connecting: 'Đang kết nối…',
  reconnecting: 'Đang kết nối lại…',
};

function Duration({ start, end }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (end) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [end]);
  const seconds = Math.max(0, Math.floor(((end || now) - start) / 1000));
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return <time className="call-clock">{parts.map(n => String(n).padStart(2, '0')).join(':')}</time>;
}

function useRingtone(incoming) {
  useEffect(() => {
    if (!incoming) return;
    let context;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      context = new Audio();
      const ring = () => {
        if (context.state !== 'running') return;
        const tone = context.createOscillator(), gain = context.createGain();
        tone.frequency.value = 620;
        gain.gain.value = 0.025;
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + .32);
        tone.connect(gain);
        gain.connect(context.destination);
        tone.start();
        tone.stop(context.currentTime + .33);
      };
      ring();
      const timer = setInterval(ring, 1600);
      return () => { clearInterval(timer); context.close().catch(() => {}); };
    } catch { context?.close().catch(() => {}); }
  }, [incoming]);
}

function Portrait({ name, url, stream, ringing }) {
  const [failed, setFailed] = useState(false);
  const halo = useRef(null);
  useEffect(() => {
    halo.current.style.transform = '';
    if (!stream?.getAudioTracks().length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    let context;
    try {
      context = new Audio();
      const meter = context.createAnalyser();
      meter.fftSize = 512;
      const samples = new Uint8Array(meter.fftSize);
      // Analyse only. The remote video element already plays the audio.
      context.createMediaStreamSource(stream).connect(meter);
      const timer = setInterval(() => {
        if (context.state !== 'running' || !halo.current) return;
        meter.getByteTimeDomainData(samples);
        let power = 0;
        for (const sample of samples) power += (sample - 128) ** 2;
        const level = Math.min(1, Math.sqrt(power / samples.length) / 18);
        halo.current.style.transform = 'scale(' + (1 + level * .22) + ')';
      }, 60);
      return () => { clearInterval(timer); context.close().catch(() => {}); };
    } catch { context?.close().catch(() => {}); }
  }, [stream]);

  const initials = name.split(/\s+/).slice(-2).map(word => word[0]).join('').toUpperCase();
  return <div className="call-portrait" aria-hidden="true">
    <div ref={halo} className={ringing ? 'call-halo is-ringing' : 'call-halo'} />
    {url && !failed
      ? <img src={url.startsWith('/api/') ? BACKEND_ORIGIN + url : url} onError={() => setFailed(true)} alt="" />
      : <span>{initials}</span>}
  </div>;
}

function Feed({ stream, local = false, muted, placement, onBlocked, videoRef }) {
  const ownRef = useRef(null);
  const ref = videoRef || ownRef;
  useEffect(() => {
    const video = ref.current;
    let active = true;
    video.srcObject = stream;
    video.play().catch(() => {
      if (!active || video.muted) return;
      // Browsers may deny autoplay with sound. Keep the picture visible
      // and let the participant enable playback from the speaker button.
      video.muted = true;
      onBlocked?.(true);
      video.play().catch(() => {});
    });
    return () => { active = false; video.srcObject = null; };
  }, [stream, onBlocked, ref]);
  return <video ref={ref} autoPlay playsInline muted={local || muted}
    className={`call-feed ${placement} ${local ? 'is-self' : ''}`}
    aria-label={local ? 'Camera của bạn' : 'Người đang gọi'} />;
}

function Action({ icon: Icon, label, tone = '', ...props }) {
  return <button type="button" className={`call-action ${tone}`} {...props}>
    <span><Icon size={23} aria-hidden="true" /></span>{label}
  </button>;
}

export default function CallOverlay({ call, onAccept, onEnd, onToggle, onFilter, onClose }) {
  const dialog = useRef(null);
  const remote = useRef(null);
  const [quiet, setQuiet] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const [tray, setTray] = useState(false);
  const { person, mode, phase, camera, muted, localStream, remoteStream } = call;
  const name = person.name || person.fullName || person.username || 'Người gọi';
  const video = mode === 'video';
  const incoming = phase === 'incoming';
  const ended = phase === 'ended';
  const hasCamera = video && !call.audioOnly;
  const showFilters = tray && camera && !ended;
  const showRemote = video && call.remoteCamera !== false && remoteStream?.getVideoTracks().length > 0;
  const showLocal = camera && !!localStream;
  const selfMain = showLocal && (showFilters || (swapped && showRemote));
  const live = selfMain || showRemote;
  const inset = showLocal && (!selfMain || showRemote);
  const wide = video && !ended && !incoming;
  const filtered = call.filterId !== 'original';
  const status = phase === 'connected' ? <Duration start={call.connectedAt} /> : labels[phase];
  const Type = video ? Video : Phone;
  useRingtone(incoming);

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    // Enter should not reject an incoming call before the user picks a button.
    element.focus();
    return () => element.close();
  }, []);

  const dismiss = event => {
    event.preventDefault();
    if (ended) onClose();
    else if (tray) setTray(false);
    else if (expanded) setExpanded(false);
  };

  const toggleSound = () => {
    if (quiet && remote.current) {
      remote.current.muted = false;
      remote.current.play().catch(() => setQuiet(true));
    }
    setQuiet(!quiet);
  };

  return createPortal(<dialog ref={dialog} onCancel={dismiss} aria-label={`Cuộc gọi với ${name}`}
    className={`call-window ${wide ? 'is-wide' : ''} ${expanded && wide ? 'is-expanded' : ''}`}>
    <div className={`call-main ${live ? 'is-live' : ''} ${inset ? 'has-inset' : ''}`}>
      {remoteStream && <Feed stream={remoteStream} videoRef={remote} muted={quiet} onBlocked={setQuiet}
        placement={!showRemote ? 'audio-only' : selfMain ? 'is-inset' : 'is-main'} />}
      {showLocal && <Feed local stream={call.previewStream || localStream} placement={selfMain ? 'is-main' : 'is-inset'} />}

      <header className="call-heading">
        {live ? <div className="call-live-info">
          <h2>{selfMain ? 'Camera của bạn' : name}</h2>
          <div>{call.remoteMuted && <MicOff size={15} aria-label="Đối phương tắt mic" />}{status}</div>
        </div> : <span className="call-kind"><Type size={18} />{video ? 'Cuộc gọi video' : 'Cuộc gọi thoại'}</span>}
        {wide && <button className="call-resize" type="button" aria-label={expanded ? 'Thu nhỏ' : 'Phóng to'}
          onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 size={19} /> : <Maximize2 size={19} />}</button>}
        {ended && <button type="button" onClick={onClose} aria-label="Đóng cuộc gọi"><X size={22} /></button>}
      </header>

      {!live && <div className="call-person">
        <Portrait name={name} url={person.avatarUrl} stream={!call.remoteMuted && !quiet ? remoteStream : null}
          ringing={incoming || phase === 'outgoing'} />
        <h2>{name}</h2>
        {ended ? <p role="status">{call.reason} {call.connectedAt && <Duration start={call.connectedAt} end={call.endedAt} />}</p>
          : <p>{status}</p>}
        {!ended && (call.remoteMuted || (video && call.remoteCamera === false)) &&
          <div className="call-indicators">
            {call.remoteMuted && <span><MicOff size={15} /> Đã tắt mic</span>}
            {video && call.remoteCamera === false && <span><VideoOff size={15} /> Đã tắt camera</span>}
          </div>}
      </div>}

      {inset && <button className="call-swap" type="button" disabled={!showRemote || showFilters}
        aria-label="Đổi vị trí hai camera" onClick={() => setSwapped(!swapped)}>
        <span>{(selfMain ? call.remoteMuted : muted) && <MicOff size={13} />}{selfMain ? name : 'Bạn'}</span>
        {showRemote && !showFilters && <ArrowLeftRight size={15} />}
      </button>}
    </div>

    {showFilters && <FilterTray call={call} onFilter={onFilter} onDone={() => setTray(false)} />}
    <footer className="call-dock">
      {ended ? <button type="button" className="call-close" onClick={onClose}>Đóng</button> : incoming ? <>
        <Action icon={PhoneOff} tone="danger" label="Từ chối" onClick={onEnd} />
        {video && <Action icon={Phone} label="Chỉ thoại" onClick={() => onAccept(true)} />}
        <Action icon={Type} tone="accept" label="Nhận cuộc gọi" onClick={() => onAccept(false)} />
      </> : <>
        <Action icon={muted ? MicOff : Mic} label={muted ? 'Bật mic' : 'Tắt mic'} aria-pressed={muted}
          disabled={!localStream} onClick={() => onToggle('audio')} />
        {hasCamera && <>
          <Action icon={camera ? Video : VideoOff} label={camera ? 'Tắt camera' : 'Bật camera'} aria-pressed={!camera}
            disabled={!localStream} onClick={() => { setTray(false); setSwapped(false); onToggle('video'); }} />
          <Action icon={Sparkles} label="Bộ lọc" tone={filtered ? 'active' : ''} aria-expanded={showFilters}
            disabled={!camera || !call.canFilter} onClick={() => setTray(!tray)} />
        </>}
        <Action icon={quiet ? VolumeX : Volume2} label={quiet ? 'Bật tiếng' : 'Tắt tiếng'}
          aria-pressed={quiet} onClick={toggleSound} />
        <Action icon={PhoneOff} tone="danger" label="Kết thúc" onClick={onEnd} />
      </>}
    </footer>
  </dialog>, document.body);
}
