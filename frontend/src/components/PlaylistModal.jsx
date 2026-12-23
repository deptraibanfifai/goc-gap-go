import React, { useEffect, useState } from 'react';
import { Heart, ListMusic, Plus, RefreshCw, Trash2 } from 'lucide-react';
import ModalDialog from './ModalDialog';
import MusicCard from './MusicCard';
import { parseMusicLink } from '../utils/music';
import api from '../services/api';

export default function PlaylistModal({ conversation, initialUrl = '', onClose }) {
  const [tracks, setTracks] = useState([]);
  const [url, setUrl] = useState(initialUrl);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [readError, setReadError] = useState('');
  const base = '/conversations/' + conversation.id + '/playlist';

  useEffect(() => {
    // Refresh only while the playlist is visible.
    const timer = setInterval(() => setRevision(value => value + 1), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(base).then(({ data }) => {
      if (active) { setTracks(data); setReadError(''); }
    }).catch(() => { if (active) setReadError('Không tải được playlist. Hãy thử lại.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [base, revision]);

  const mutate = async (method, path, body) => {
    setBusy(true);
    setError('');
    try {
      await api[method](base + path, body);
      setRevision(value => value + 1);
      return true;
    } catch (failure) {
      setError(failure.response?.data?.message || 'Không cập nhật được playlist. Hãy thử lại.');
      return false;
    } finally { setBusy(false); }
  };

  const add = async event => {
    event.preventDefault();
    const link = parseMusicLink(url);
    if (!link) { setError('Dùng link video YouTube hoặc bài hát Spotify hợp lệ (HTTPS).'); return; }
    if (!title.trim()) { setError('Nhập tên bài hát.'); return; }
    if (await mutate('post', '', { title: title.trim(), url: link.url })) {
      setTitle('');
      setUrl('');
    }
  };

  return <ModalDialog title="Playlist của nhóm" onClose={onClose}>
    <div className="group-playlist">
      <div className="playlist-heading"><span>{conversation.title || 'Nhóm trò chuyện'} · {tracks.length}/100 bài</span>
        <button type="button" disabled={loading || busy} onClick={() => setRevision(value => value + 1)} aria-label="Làm mới playlist"><RefreshCw size={18} /></button>
      </div>
      <form className="music-form" onSubmit={add}>
        <label>Tên bài hát<input required maxLength={120} value={title} disabled={busy}
          onChange={event => setTitle(event.target.value)} placeholder="Tên bài hát và nghệ sĩ" /></label>
        <label>Link YouTube hoặc Spotify<input type="url" required maxLength={2048} value={url} disabled={busy}
          onChange={event => setUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=…" /></label>
        <button type="submit" className="music-primary" disabled={busy || loading || !!readError || tracks.length >= 100 || !title.trim() || !parseMusicLink(url)}><Plus size={18} /> Thêm bài hát</button>
      </form>
      {error && <p role="alert" className="music-error">{error}</p>}
      {readError && <p role="alert" className="music-error">{readError}</p>}
      {loading && <p className="profile-hint" role="status">Đang cập nhật playlist…</p>}
      {!loading && !readError && !tracks.length && <div className="playlist-empty"><ListMusic size={30} /><p>Thêm bài đầu tiên để cùng nhóm chia sẻ gu nhạc.</p></div>}
      {!readError && <ul className="playlist-tracks">
        {tracks.map(track => <li key={track.id}>
          <MusicCard link={track} title={track.title} />
          <div className="playlist-track-footer"><small>Đề xuất bởi {track.addedByName || 'Thành viên'}</small>
            <div><button type="button" className="playlist-vote" disabled={busy || loading} aria-pressed={track.voted}
              aria-label={track.voted ? 'Bỏ bình chọn ' + track.title : 'Bình chọn ' + track.title}
              onClick={() => mutate(track.voted ? 'delete' : 'put', '/' + track.id + '/vote')}><Heart size={17} fill={track.voted ? 'currentColor' : 'none'} />{track.votes}</button>
            {track.canRemove && <button type="button" disabled={busy || loading} aria-label={'Xóa ' + track.title + ' khỏi playlist'}
              onClick={() => { if (window.confirm('Xóa “' + track.title + '” khỏi playlist?')) mutate('delete', '/' + track.id); }}><Trash2 size={17} /></button>}
            </div>
          </div>
        </li>)}
      </ul>}
    </div>
  </ModalDialog>;
}
