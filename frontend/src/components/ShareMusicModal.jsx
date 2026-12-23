import React, { useState } from 'react';
import { ListMusic, Send } from 'lucide-react';
import ModalDialog from './ModalDialog';
import MusicCard from './MusicCard';
import { parseMusicLink } from '../utils/music';

export default function ShareMusicModal({ onClose, onSend, onOpenPlaylist }) {
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const link = parseMusicLink(url);

  const submit = async event => {
    event.preventDefault();
    if (!link) { setError('Dán link video YouTube hoặc bài hát Spotify hợp lệ (HTTPS).'); return; }
    setSending(true);
    setError('');
    try {
      const sent = await onSend(link.url + (note.trim() ? '\n' + note.trim() : ''));
      if (!sent) throw new Error();
      onClose();
    } catch { setError('Chưa gửi được bài hát. Kiểm tra kết nối rồi thử lại.'); }
    finally { setSending(false); }
  };

  return <ModalDialog title="Chia sẻ bài hát" onClose={onClose}>
    <form className="music-form" onSubmit={submit}>
      <label>Link YouTube hoặc Spotify
        <input type="url" value={url} maxLength={2048} required disabled={sending}
          placeholder="https://open.spotify.com/track/…" onChange={event => setUrl(event.target.value)} />
      </label>
      <label>Lời nhắn
        <textarea value={note} maxLength={1800} rows={3} disabled={sending}
          placeholder="Bài này làm mình nhớ đến…" onChange={event => setNote(event.target.value)} />
      </label>
      {link && <MusicCard link={link} note={note} />}
      {error && <p role="alert" className="music-error">{error}</p>}
      <div className="music-form-actions">
        {onOpenPlaylist && <button type="button" disabled={sending} onClick={onOpenPlaylist}><ListMusic size={18} /> Playlist của nhóm</button>}
        <button type="submit" className="music-primary" disabled={sending || !link}><Send size={17} />{sending ? 'Đang gửi…' : 'Gửi bài hát'}</button>
      </div>
    </form>
  </ModalDialog>;
}
