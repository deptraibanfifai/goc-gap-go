import React from 'react';
import { ExternalLink, Music2, ListMusic } from 'lucide-react';
import './MusicStyles.css';

export default function MusicCard({ link, title, note, onAddToPlaylist }) {
  return <div className="music-card">
    <a href={link.url} target="_blank" rel="noopener noreferrer" className="music-open">
      <span className="music-art" aria-hidden="true"><Music2 size={28} /></span>
      <span className="music-details"><small>{link.provider}</small><strong>{title || 'Nghe trên ' + link.provider}</strong>
        <span>Mở nghe <ExternalLink size={13} /></span></span>
    </a>
    {note && <p className="music-note">{note}</p>}
    {onAddToPlaylist && <button className="music-add" type="button" onClick={onAddToPlaylist}>
      <ListMusic size={16} /> Thêm vào playlist
    </button>}
  </div>;
}
