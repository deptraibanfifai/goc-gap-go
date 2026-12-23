export function parseAlbum(content) {
  if (typeof content !== 'string' || content[0] !== '{') return null;
  try {
    const data = JSON.parse(content);
    if (!data || !Array.isArray(data.images) || !data.images.length || data.images.length > 10) return null;
    if (data.images.some(url => typeof url !== 'string' || !url.startsWith('/api/files/'))) return null;
    return { caption: typeof data.caption === 'string' ? data.caption : '', images: data.images };
  } catch {
    return null;
  }
}
