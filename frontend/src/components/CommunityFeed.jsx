import React, { useEffect, useRef, useState } from 'react';
import { Camera, MessageCircle, PenLine, Send, Trash2, Sparkles, ImagePlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { backendResourceUrl } from '../services/backendConfig';
import { getCameraCaptureSize } from '../utils/cameraCapture';
import EmojiPicker from './EmojiPicker';

const timeLabel = value => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
};

const reactions = [
  ['LIKE', '👍', 'Thích'], ['LOVE', '❤️', 'Yêu thích'], ['CARE', '🥰', 'Thương thương'],
  ['HAHA', '😆', 'Haha'], ['WOW', '😮', 'Wow'], ['SAD', '😢', 'Buồn'], ['ANGRY', '😡', 'Phẫn nộ'],
];

export default function CommunityFeed({ user, onError, authorId }) {
  const [posts, setPosts] = useState([]);
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef(null);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [reactionOpen, setReactionOpen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [comments, setComments] = useState({});
  const [openComments, setOpenComments] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentPages, setCommentPages] = useState({});
  const [moreComments, setMoreComments] = useState({});

  useEffect(() => {
    let alive = true;
    const path = authorId ? `/community/posts/by-user/${authorId}` : '/community/posts';
    api.get(path).then(({ data }) => {
      if (!alive) return;
      setPosts(data);
      setHasMore(data.length === 10);
    }).catch(() => { if (alive) onError('Không tải được bảng tin. Hãy thử tải lại trang.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [onError, authorId]);

  useEffect(() => {
    if (!file) { setFilePreview(''); return; }
    const url = URL.createObjectURL(file);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!cameraOpen) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      onError('Trình duyệt không hỗ trợ camera hoặc trang chưa dùng HTTPS.');
      setCameraOpen(false);
      return;
    }

    let stream;
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(cameraStream => {
        if (cancelled) {
          cameraStream.getTracks().forEach(track => track.stop());
          return;
        }
        stream = cameraStream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        if (cancelled) return;
        setCameraOpen(false);
        onError('Không mở được camera. Hãy kiểm tra quyền truy cập camera của trình duyệt.');
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach(track => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [cameraOpen, onError]);

  const selectFile = selected => {
    if (!['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm'].includes(selected.type) || selected.size > 20 * 1024 * 1024) {
      onError('Chọn ảnh PNG/JPG/WebP hoặc video MP4/WebM, tối đa 20 MB.');
      return false;
    }
    setFile(selected);
    setCameraOpen(false);
    onError('');
    return true;
  };

  const pickFile = event => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    selectFile(selected);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const size = video && getCameraCaptureSize(video.videoWidth, video.videoHeight);
    if (!video || !size) {
      onError('Camera chưa sẵn sàng. Vui lòng đợi hình ảnh hiện lên rồi chụp lại.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) {
      onError('Không thể xử lý ảnh chụp trên trình duyệt này.');
      return;
    }
    context.drawImage(video, 0, 0, size.width, size.height);
    canvas.toBlob(blob => {
      if (!blob) {
        onError('Không thể tạo ảnh chụp. Vui lòng thử lại.');
        return;
      }
      selectFile(new File([blob], `goc-gap-go-${Date.now()}.jpg`, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  };

  const publish = async event => {
    event.preventDefault();
    if ((!draft.trim() && !file) || posting) return;
    setPosting(true);
    onError('');
    try {
      let data;
      if (file) {
        const payload = new FormData();
        payload.append('content', draft.trim());
        payload.append('file', file);
        ({ data } = await api.post('/community/posts/media', payload, { headers: { 'Content-Type': undefined } }));
      } else ({ data } = await api.post('/community/posts', { content: draft.trim() }));
      setPosts(previous => [data, ...previous]);
      setDraft('');
      setFile(null);
    } catch (failure) { onError(failure.response?.data?.message || 'Không đăng được bài viết.'); }
    finally { setPosting(false); }
  };

  const saveEdit = async id => {
    if (!editDraft.trim() && !posts.find(post => post.id === id)?.mediaUrl) return;
    setBusyId(id);
    try {
      const { data } = await api.put(`/community/posts/${id}`, { content: editDraft.trim() });
      setPosts(previous => previous.map(post => post.id === id ? data : post));
      setEditingId(null);
    } catch (failure) { onError(failure.response?.data?.message || 'Không sửa được bài viết.'); }
    finally { setBusyId(null); }
  };

  const remove = async id => {
    setBusyId(id);
    onError('');
    try {
      await api.delete(`/community/posts/${id}`);
      setPosts(previous => previous.filter(post => post.id !== id));
    } catch (failure) { onError(failure.response?.data?.message || 'Không xóa được bài viết.'); }
    finally { setBusyId(null); }
  };

  const toggleLike = async (post, type = 'LIKE') => {
    setBusyId(post.id);
    onError('');
    try {
      const { data } = post.myReaction === type
        ? await api.delete(`/community/posts/${post.id}/like`)
        : await api.put(`/community/posts/${post.id}/reaction`, { type });
      setPosts(previous => previous.map(item => item.id === post.id ? data : item));
      setReactionOpen(null);
    } catch (failure) { onError(failure.response?.data?.message || 'Không cập nhật được lượt thích.'); }
    finally { setBusyId(null); }
  };

  const showComments = async id => {
    if (openComments[id]) {
      setOpenComments(previous => ({ ...previous, [id]: false }));
      return;
    }
    setOpenComments(previous => ({ ...previous, [id]: true }));
    if (comments[id]) return;
    try {
      const { data } = await api.get(`/community/posts/${id}/comments`);
      setComments(previous => ({ ...previous, [id]: data }));
      setMoreComments(previous => ({ ...previous, [id]: data.length === 20 }));
    } catch (failure) {
      setOpenComments(previous => ({ ...previous, [id]: false }));
      onError(failure.response?.data?.message || 'Không tải được bình luận.');
    }
  };

  const loadMoreComments = async id => {
    const nextPage = (commentPages[id] || 0) + 1;
    try {
      const { data } = await api.get(`/community/posts/${id}/comments`, { params: { page: nextPage } });
      setComments(previous => ({ ...previous, [id]: [...(previous[id] || []),
        ...data.filter(item => !(previous[id] || []).some(old => old.id === item.id))] }));
      setCommentPages(previous => ({ ...previous, [id]: nextPage }));
      setMoreComments(previous => ({ ...previous, [id]: data.length === 20 }));
    } catch { onError('Không tải được thêm bình luận.'); }
  };

  const submitComment = async (event, postId) => {
    event.preventDefault();
    const text = commentDrafts[postId]?.trim();
    if (!text || busyId === postId) return;
    setBusyId(postId);
    onError('');
    try {
      const { data } = await api.post(`/community/posts/${postId}/comments`, { content: text });
      setComments(previous => ({ ...previous, [postId]: [data, ...(previous[postId] || [])] }));
      setPosts(previous => previous.map(item => item.id === postId ? { ...item, comments: item.comments + 1 } : item));
      setCommentDrafts(previous => ({ ...previous, [postId]: '' }));
    } catch (failure) { onError(failure.response?.data?.message || 'Không gửi được bình luận.'); }
    finally { setBusyId(null); }
  };

  const removeComment = async (postId, commentId) => {
    setBusyId(postId);
    onError('');
    try {
      await api.delete(`/community/posts/${postId}/comments/${commentId}`);
      setComments(previous => ({ ...previous, [postId]: (previous[postId] || []).filter(item => item.id !== commentId) }));
      setPosts(previous => previous.map(item => item.id === postId ? { ...item, comments: Math.max(0, item.comments - 1) } : item));
    } catch (failure) { onError(failure.response?.data?.message || 'Không xóa được bình luận.'); }
    finally { setBusyId(null); }
  };

  const loadMorePosts = async () => {
    onError('');
    try {
      const path = authorId ? `/community/posts/by-user/${authorId}` : '/community/posts';
      const { data } = await api.get(path, { params: { page: page + 1 } });
      setPosts(previous => [...previous, ...data.filter(item => !previous.some(old => old.id === item.id))]);
      setPage(previous => previous + 1);
      setHasMore(data.length === 10);
    } catch { onError('Không tải được thêm bài viết.'); }
  };

  return (
    <section className="community-feed" id="community-feed">
      <div className="community-section-title">
        <div><span>01 / BẢNG TIN</span><h2>Câu chuyện gặp gỡ</h2></div>
        <span className="community-feed-caption"><Sparkles size={16} /> Chia sẻ, làm quen, kết nối</span>
      </div>
      {!authorId && <form className="community-compose" onSubmit={publish}>
        <div className="community-compose-top"><img src={backendResourceUrl(user?.avatarUrl)} alt="" /><div><strong>{user?.fullName || user?.username}</strong><small>Chia sẻ với mọi người trong Góc gặp gỡ</small></div></div>
        <div className="social-post-prompts" aria-label="Gợi ý bài viết">
          <button type="button" onClick={() => setDraft('Một chút về mình: ')}>Giới thiệu bản thân</button>
          <button type="button" onClick={() => setDraft('Mình thích ')}>Chia sẻ sở thích</button>
          <button type="button" onClick={() => setDraft('Mình muốn làm quen với người ')}>Muốn làm quen</button>
        </div>
        <label htmlFor="community-post-content" className="sr-only">Nội dung bài viết</label>
        <textarea id="community-post-content" rows={3} maxLength={2000} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Bạn muốn chia sẻ gì để bắt đầu làm quen?" />
        {file && <div className="social-media-preview">{file.type.startsWith('video/') ? <video src={filePreview} controls /> : <img src={filePreview} alt="Ảnh sẽ đăng" />}<button type="button" onClick={() => setFile(null)} aria-label="Bỏ tệp"><X size={17} /></button></div>}
        <div className="social-file-picker"><EmojiPicker onSelect={emoji => setDraft(text => (text + emoji).slice(0, 2000))} /><label><ImagePlus size={18} /> Ảnh hoặc video<input type="file" accept=".jpg,.jpeg,.webp,.png,.mp4,.webm,image/png,image/jpeg,image/webp,video/mp4,video/webm" onChange={pickFile} hidden /></label><button className="community-quiet social-camera-toggle" type="button" onClick={() => { onError(''); setCameraOpen(open => !open); }}><Camera size={17} /> {cameraOpen ? 'Đóng camera' : 'Chụp ảnh'}</button><span>Tối đa 20 MB</span></div>
        {cameraOpen && <div className="social-camera-capture"><video ref={videoRef} autoPlay muted playsInline aria-label="Xem trước camera" /><div className="social-camera-actions"><button className="community-action" type="button" onClick={capturePhoto}><Camera size={17} /> Chụp ảnh</button><button className="community-quiet" type="button" onClick={() => setCameraOpen(false)}>Hủy</button></div></div>}
        <div className="community-compose-bottom"><span>{draft.length}/2000 ký tự</span><button type="submit" disabled={posting || (!draft.trim() && !file)}><PenLine size={16} /> {posting ? 'Đang đăng...' : 'Đăng bài'}</button></div>
      </form>}
      {loading ? <p className="community-placeholder">Đang tải bảng tin...</p> : posts.length === 0
        ? <div className="community-feed-empty"><Sparkles size={29} /><h3>Chưa có bài viết nào</h3><p>Hãy giới thiệu về bạn hoặc chia sẻ một sở thích để bắt đầu làm quen.</p></div>
        : <div className="community-posts">{posts.map(post => (
          <article className="community-post" key={post.id}>
            <div className="community-post-head"><Link to={`/profile/${post.authorId}`}><img src={backendResourceUrl(post.avatarUrl)} alt="" /></Link><div><Link to={`/profile/${post.authorId}`} className="social-author-name">{post.authorName}</Link><span>@{post.username} · {timeLabel(post.createdAt)} {post.updatedAt && '· Đã chỉnh sửa'}</span></div>
              {post.authorId === user?.id && <div className="social-own-actions"><button type="button" disabled={busyId === post.id} title="Sửa bài viết" onClick={() => { setEditingId(post.id); setEditDraft(post.content); }}><PenLine size={17} /></button><button type="button" disabled={busyId === post.id} title="Xóa bài viết" onClick={() => remove(post.id)}><Trash2 size={17} /></button></div>}
            </div>
            {editingId === post.id ? <div className="social-edit-post"><textarea maxLength={2000} value={editDraft} onChange={event => setEditDraft(event.target.value)} aria-label="Sửa bài viết" /><button type="button" onClick={() => setEditingId(null)}>Hủy</button><button type="button" disabled={busyId === post.id} onClick={() => saveEdit(post.id)}>Lưu</button></div> : <p className="community-post-content">{post.content}</p>}
            {post.mediaUrl && <div className="social-post-media">{post.mediaType === 'VIDEO' ? <video controls preload="metadata" src={backendResourceUrl(post.mediaUrl)} /> : <img loading="lazy" src={backendResourceUrl(post.mediaUrl)} alt="Ảnh trong bài viết" />}</div>}
            <div className="community-post-counts"><span>{post.likes} lượt thích</span><span>{post.comments} bình luận</span></div>
            <div className="community-post-actions">
              <div className="social-reaction-control"><button type="button" aria-pressed={post.likedByMe} disabled={busyId === post.id} onClick={() => toggleLike(post, post.myReaction || 'LIKE')}><span className="glass-selected-reaction" aria-hidden="true">{reactions.find(item => item[0] === (post.myReaction || 'LIKE'))?.[1] || '👍'}</span> {reactions.find(item => item[0] === post.myReaction)?.[2] || 'Thích'}</button><button type="button" aria-label="Chọn cảm xúc" aria-expanded={reactionOpen === post.id} onClick={() => setReactionOpen(reactionOpen === post.id ? null : post.id)}>▾</button>{reactionOpen === post.id && <div className="social-reaction-menu">{reactions.map(([type, emoji, label]) => <button type="button" key={type} title={label} aria-label={label} onClick={() => toggleLike(post, type)}>{emoji}</button>)}</div>}</div>
              <button type="button" aria-expanded={!!openComments[post.id]} onClick={() => showComments(post.id)}><MessageCircle size={18} /> Bình luận</button>
            </div>
            {openComments[post.id] && <div className="community-comments">
              <form onSubmit={event => submitComment(event, post.id)}><img src={backendResourceUrl(user?.avatarUrl)} alt="" /><input aria-label="Viết bình luận" maxLength={500} placeholder="Viết bình luận..." value={commentDrafts[post.id] || ''} onChange={event => setCommentDrafts(previous => ({ ...previous, [post.id]: event.target.value }))} /><button type="submit" disabled={busyId === post.id || !commentDrafts[post.id]?.trim()} aria-label="Gửi bình luận"><Send size={17} /></button></form>
              {(comments[post.id] || []).map(comment => <div className="community-comment" key={comment.id}><img src={backendResourceUrl(comment.avatarUrl)} alt="" /><div><strong>{comment.authorName}</strong><small>{timeLabel(comment.createdAt)}</small><p>{comment.content}</p></div>{(comment.authorId === user?.id || post.authorId === user?.id) && <button disabled={busyId === post.id} type="button" onClick={() => removeComment(post.id, comment.id)} title="Xóa bình luận" aria-label="Xóa bình luận"><Trash2 size={15} /></button>}</div>)}
              {moreComments[post.id] && <button type="button" className="community-more-comments" onClick={() => loadMoreComments(post.id)}>Xem thêm bình luận</button>}
              {comments[post.id]?.length === 0 && <p className="community-muted">Hãy để lại bình luận đầu tiên.</p>}
            </div>}
          </article>
        ))}</div>}
      {hasMore && <button className="community-load" type="button" onClick={loadMorePosts}>Xem thêm bài viết</button>}
    </section>
  );
}
