const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const TRACK_ID = /^[A-Za-z0-9]{22}$/;

export function parseMusicLink(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  const text = value.trim();
  if (/[\s\u0000-\u001f]/.test(text)) return null;
  let url;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  let videoId;
  if (host === 'youtu.be') videoId = url.pathname.slice(1);
  if (['youtube.com', 'www.youtube.com', 'music.youtube.com'].includes(host)) {
    if (url.pathname === '/watch') videoId = url.searchParams.get('v');
    else videoId = /^\/(?:shorts|live)\/([A-Za-z0-9_-]{11})$/.exec(url.pathname)?.[1];
  }
  if (videoId && VIDEO_ID.test(videoId)) {
    return { provider: 'YouTube', url: 'https://www.youtube.com/watch?v=' + videoId };
  }
  if (host === 'open.spotify.com') {
    const trackId = /^\/(?:intl-[a-z]{2}\/)?track\/([A-Za-z0-9]{22})$/.exec(url.pathname)?.[1];
    if (trackId && TRACK_ID.test(trackId)) {
      return { provider: 'Spotify', url: 'https://open.spotify.com/track/' + trackId };
    }
  }
  return null;
}

export function parseMusicMessage(content) {
  if (typeof content !== 'string') return null;
  const [first, ...lines] = content.split('\n');
  const link = parseMusicLink(first);
  return link ? { ...link, note: lines.join('\n').trim() } : null;
}
