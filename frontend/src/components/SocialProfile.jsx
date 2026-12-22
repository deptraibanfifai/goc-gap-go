import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Link as LinkIcon, PenLine, Plus } from 'lucide-react';
import api from '../services/api';
import { backendResourceUrl } from '../services/backendConfig';
import { useAuth } from '../context/AuthContext';
import CommunityFeed from './CommunityFeed';
import MeetingProfileEditor from './MeetingProfileEditor';

export default function SocialProfile({ userId }) {
  const { user, applyProfile } = useAuth();
  const own = String(user?.id) === String(userId);
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState('');
  const [statusDraft, setStatusDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [editingStatus, setEditingStatus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [{ data: person }, { data: notes }] = await Promise.all([
        api.get(`/meeting/${userId}`), api.get('/users/notes'),
      ]);
      setProfile(person);
      setStatus(notes.find(note => String(note.id) === String(userId))?.statusText || '');
      setError('');
    } catch (failure) { setError(failure.response?.data?.message || 'Hồ sơ này chưa công khai hoặc không tải được.'); }
  }, [userId]);

  useEffect(() => { refresh(); }, [refresh]);

  const avatarChange = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 20 * 1024 * 1024) {
      setError('Chọn ảnh PNG/JPEG tối đa 20 MB.'); return;
    }
    setBusy(true);
    try {
      const form = new FormData(); form.append('file', file);
      const { data } = await api.post('/users/me/avatar', form, { headers: { 'Content-Type': undefined } });
      applyProfile(data);
      await refresh();
    } catch (failure) { setError(failure.response?.data?.message || 'Không tải được ảnh đại diện.'); }
    finally { setBusy(false); }
  };

  const saveStatus = async event => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put('/users/me/note', { text: statusDraft.trim() });
      applyProfile(data);
      setStatus(data.statusText || '');
      setEditingStatus(false);
      setError('');
    } catch (failure) { setError(failure.response?.data?.message || 'Không lưu được trạng thái.'); }
    finally { setBusy(false); }
  };

  if (!profile) return <div className="social-profile-page">{error ? <p className="community-error" role="alert">{error}</p> : <p>Đang tải trang cá nhân...</p>}</div>;

  return <div className="social-profile-page social-user-profile">
    <div className="social-profile-cover" aria-hidden="true" />
    <div className="social-profile-identity">
      <div className="social-profile-avatar"><img src={backendResourceUrl(own ? user?.avatarUrl : profile.avatarUrl)} alt="Ảnh đại diện" />{own && <label title="Đổi ảnh đại diện"><Camera size={18} /><input type="file" accept="image/png,image/jpeg" hidden disabled={busy} onChange={avatarChange} /></label>}</div>
      <div><h1>{profile.fullName}</h1><p>@{profile.username}</p>{status && <span className="social-status-pill">{status}</span>}</div>
      {own && <button className="community-quiet" type="button" onClick={() => setEditing(!editing)}><PenLine size={16} /> {editing ? 'Đóng chỉnh sửa' : 'Chỉnh sửa hồ sơ'}</button>}
    </div>
    {error && <p className="community-error" role="alert">{error}</p>}
    <div className="social-profile-tabs"><strong>Bài viết</strong><strong>Giới thiệu</strong></div>
    <div className="social-profile-body">
      <aside className="community-panel social-profile-intro"><h2>Giới thiệu</h2><p>{profile.bio || 'Chưa có lời giới thiệu.'}</p>
        {profile.interests && <p><strong>Sở thích:</strong> {profile.interests}</p>}
        {profile.websiteUrl && <a href={profile.websiteUrl} target="_blank" rel="noopener noreferrer"><LinkIcon size={16} /> {profile.websiteUrl}</a>}
        {own && <button type="button" className="community-quiet" onClick={() => { setStatusDraft(status); setEditingStatus(!editingStatus); }}><Plus size={16} /> {status ? 'Sửa trạng thái' : 'Đăng trạng thái'}</button>}
        {editingStatus && <form onSubmit={saveStatus}><input maxLength={80} value={statusDraft} onChange={event => setStatusDraft(event.target.value)} placeholder="Bạn đang nghĩ gì?" aria-label="Trạng thái" /><button className="community-action" disabled={busy} type="submit">Lưu</button></form>}
        {status && <small>Trạng thái tự hết hạn sau 24 giờ và hiển thị trong Messenger.</small>}
      </aside>
      <div>{editing && own && <MeetingProfileEditor user={user} onSaved={() => { setEditing(false); refresh(); }} />}
        <CommunityFeed user={user} authorId={userId} onError={setError} /></div>
    </div>
  </div>;
}
