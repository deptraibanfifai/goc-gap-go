import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, ImagePlus, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { backendResourceUrl } from '../services/backendConfig';
import { groupStories, validateStoryFiles } from '../utils/stories';

const avatarUrl = person => backendResourceUrl(person.avatarUrl
  || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(person.username || person.userId)}`);

export default function StoriesStrip() {
  const { user } = useAuth();
  const [stories, setStories] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewerPosition, setViewerPosition] = useState(null);
  const [files, setFiles] = useState([]);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [viewerImage, setViewerImage] = useState('');
  const [viewerImageError, setViewerImageError] = useState('');
  const galleryInput = useRef(null);
  const cameraInput = useRef(null);
  const groups = useMemo(() => groupStories(stories), [stories]);
  const previews = useMemo(() => files.map(file => URL.createObjectURL(file)), [files]);
  const viewerGroup = viewerPosition ? groups[viewerPosition.groupIndex] : null;
  const viewerStory = viewerGroup?.stories[viewerPosition?.storyIndex];

  useEffect(() => {
    if (!user?.id) return undefined;
    let active = true;
    const load = () => api.get('/stories').then(({ data }) => {
      if (active) { setStories(data); setLoadError(''); }
    }).catch(() => {
      if (active) setLoadError('Không tải được tin của bạn bè.');
    });
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user?.id]);

  useEffect(() => () => previews.forEach(url => URL.revokeObjectURL(url)), [previews]);

  const stepViewer = useCallback(direction => {
    setViewerPosition(current => {
      if (!current) return current;
      const group = groups[current.groupIndex];
      const story = group?.stories[current.storyIndex];
      if (!story) return null;
      if (direction > 0 && current.imageIndex + 1 < story.images.length)
        return { ...current, imageIndex: current.imageIndex + 1 };
      if (direction < 0 && current.imageIndex > 0)
        return { ...current, imageIndex: current.imageIndex - 1 };

      let groupIndex = current.groupIndex;
      let storyIndex = current.storyIndex + direction;
      if (storyIndex >= group.stories.length && direction > 0) {
        groupIndex++;
        storyIndex = 0;
      } else if (storyIndex < 0 && direction < 0) {
        groupIndex--;
        storyIndex = groups[groupIndex]?.stories.length - 1;
      }
      const nextGroup = groups[groupIndex];
      if (!nextGroup || storyIndex < 0) return direction > 0 ? null : current;
      return {
        groupIndex,
        storyIndex,
        imageIndex: direction > 0 ? 0 : nextGroup.stories[storyIndex].images.length - 1,
      };
    });
  }, [groups]);

  useEffect(() => {
    if (!viewerPosition) return undefined;
    const handleKey = event => {
      if (event.key === 'Escape') setViewerPosition(null);
      if (event.key === 'ArrowRight') stepViewer(1);
      if (event.key === 'ArrowLeft') stepViewer(-1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [viewerPosition, stepViewer]);

  useEffect(() => {
    if (!viewerStory || !viewerPosition) return undefined;
    let active = true;
    let objectUrl;
    setViewerImage('');
    setViewerImageError('');
    const mediaPath = viewerStory.images[viewerPosition.imageIndex].replace(/^\/api/, '');
    api.get(mediaPath, { responseType: 'blob' }).then(({ data }) => {
      if (active) {
        objectUrl = URL.createObjectURL(data);
        setViewerImage(objectUrl);
      }
    }).catch(() => {
      if (active) setViewerImageError('Không tải được ảnh. Tin có thể đã hết hạn hoặc bạn không còn là bạn bè.');
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [viewerStory, viewerPosition]);

  const chooseFiles = event => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selected.length) return;
    const next = [...files, ...selected];
    const validation = validateStoryFiles(next);
    if (validation) { setError(validation); return; }
    setFiles(next);
    setError('');
  };

  const removeFile = index => {
    const next = files.filter((_, fileIndex) => fileIndex !== index);
    setFiles(next);
    setError(next.length ? validateStoryFiles(next) : '');
  };

  const closeComposer = () => {
    if (uploading) return;
    setComposerOpen(false);
    setFiles([]);
    setCaption('');
    setError('');
  };

  const submitStory = async event => {
    event.preventDefault();
    const validation = validateStoryFiles(files);
    if (validation) { setError(validation); return; }
    const form = new FormData();
    files.forEach(file => form.append('images', file));
    form.append('caption', caption);
    setUploading(true);
    setError('');
    try {
      const { data } = await api.post('/stories', form, { headers: { 'Content-Type': undefined } });
      setStories(current => [...current, data]);
      setComposerOpen(false);
      setFiles([]);
      setCaption('');
    } catch (failure) {
      setError(failure.response?.data?.message || 'Không đăng được tin. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  };

  const openGroup = groupIndex => setViewerPosition({ groupIndex, storyIndex: 0, imageIndex: 0 });

  if (!user) return null;
  return <>
    <section className="v2-stories" aria-label="Tin của bạn bè">
      <div className="v2-stories-row">
        <button type="button" className="v2-story-person v2-story-add" onClick={() => setComposerOpen(true)}
          aria-label="Tạo tin mới">
          <span className="v2-story-avatar"><img src={backendResourceUrl(user.avatarUrl)} alt="" /><i><Plus size={14} /></i></span>
          <span>Tạo tin</span>
        </button>
        {groups.map((group, index) => {
          const latest = group.stories.at(-1);
          return <button type="button" key={group.userId} className="v2-story-person"
            aria-label={`Xem tin của ${latest.fullName}`} onClick={() => openGroup(index)}>
            <span className="v2-story-avatar has-story"><img src={avatarUrl(latest)} alt="" /></span>
            <span>{group.userId === user.id ? 'Tin của bạn' : latest.fullName}</span>
          </button>;
        })}
      </div>
      {loadError && <p className="v2-story-error" role="status">{loadError}</p>}
    </section>

    {composerOpen && <div className="v2-story-backdrop">
      <section className="v2-story-composer" role="dialog" aria-modal="true" aria-labelledby="v2-story-title">
        <header><div><span>TIN CỦA BẠN BÈ</span><h2 id="v2-story-title">Tạo tin</h2></div>
          <button type="button" aria-label="Đóng" onClick={closeComposer} disabled={uploading}><X size={20} /></button></header>
        <form onSubmit={submitStory}>
          <input ref={galleryInput} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={chooseFiles} />
          <input ref={cameraInput} type="file" accept="image/png,image/jpeg,image/webp" capture="environment" hidden onChange={chooseFiles} />
          <div className="v2-story-picker">
            <button type="button" onClick={() => galleryInput.current?.click()}><ImagePlus size={18} /> Chọn từ thư viện</button>
            <button type="button" onClick={() => cameraInput.current?.click()}><Camera size={18} /> Chụp ảnh</button>
            <span>{files.length}/10 ảnh · Bạn bè · 24 giờ</span>
          </div>
          {previews.length > 0 && <div className="v2-story-previews">
            {previews.map((src, index) => <div key={`${files[index].name}-${index}`}>
              <img src={src} alt={`Ảnh xem trước ${index + 1}`} />
              <button type="button" aria-label={`Xóa ảnh ${index + 1}`} onClick={() => removeFile(index)}><X size={14} /></button>
            </div>)}
          </div>}
          <label className="v2-story-caption">Caption
            <textarea value={caption} maxLength={2000} onChange={event => setCaption(event.target.value)}
              placeholder="Viết caption cho ảnh…" rows={3} />
          </label>
          {error && <p className="v2-story-error" role="alert">{error}</p>}
          <button className="v2-story-submit" type="submit" disabled={uploading || !files.length}>
            {uploading ? 'Đang đăng…' : 'Đăng tin'}
          </button>
        </form>
      </section>
    </div>}

    {viewerStory && viewerPosition && <div className="v2-story-backdrop v2-story-viewer-backdrop" onClick={() => setViewerPosition(null)}>
      <section className="v2-story-viewer" role="dialog" aria-modal="true"
        aria-label={`Tin của ${viewerStory.fullName}`} onClick={event => event.stopPropagation()}>
        <div className="v2-story-progress" aria-hidden="true">
          {viewerStory.images.map((_, index) => <span key={index}><i className={index <= viewerPosition.imageIndex ? 'complete' : ''} /></span>)}
        </div>
        <header>
          <span className="v2-story-viewer-user"><img src={avatarUrl(viewerStory)} alt="" /><strong>{viewerStory.fullName}</strong></span>
          <button type="button" aria-label="Đóng tin" onClick={() => setViewerPosition(null)}><X size={20} /></button>
        </header>
        {viewerImage && <img className="v2-story-image" src={viewerImage}
          alt={`Ảnh ${viewerPosition.imageIndex + 1} trong tin của ${viewerStory.fullName}`} />}
        {viewerImageError && <p className="v2-story-image-error" role="alert">{viewerImageError}</p>}
        {viewerStory.caption && <p className="v2-story-viewer-caption">{viewerStory.caption}</p>}
        <button type="button" className="v2-story-nav previous" aria-label="Ảnh trước" onClick={() => stepViewer(-1)}><ChevronLeft /></button>
        <button type="button" className="v2-story-nav next" aria-label="Ảnh tiếp" onClick={() => stepViewer(1)}><ChevronRight /></button>
      </section>
    </div>}
  </>;
}
