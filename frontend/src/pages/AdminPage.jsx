import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowDownLeft, ArrowUpRight, Check, Cloud, LayoutDashboard, LogOut, MessageSquare, Search, Shield, UserRound, Users, UserRoundX, UserRoundCheck, RefreshCw, Cable, List, Clock3, Radio } from 'lucide-react';
import api from '../services/api';
import { backendResourceUrl } from '../services/backendConfig';
import { useAuth } from '../context/AuthContext';
import ModalDialog from '../components/ModalDialog';
import './AdminGlass.css';
import AdminReportsPanel from '../components/AdminReportsPanel';

export default function AdminPage() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [monitor, setMonitor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [logType, setLogType] = useState('ALL');
  const [pendingUser, setPendingUser] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes, monitorRes] = await Promise.all([api.get('/admin/stats'), api.get('/admin/users'), api.get('/admin/monitor')]);
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setMonitor(monitorRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được dữ liệu quản trị.');
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) { navigate('/'); return; }
    loadData();
    const timer = window.setInterval(() => loadData(true), 10000);
    return () => window.clearInterval(timer);
  }, [isAdmin, navigate, loadData]);

  const filteredUsers = useMemo(() => users.filter((item) => {
    const needle = query.trim().toLowerCase();
    const matchesQuery = !needle || `${item.username || ''} ${item.fullName || ''}`.toLowerCase().includes(needle);
    return matchesQuery && (filter === 'ALL' || item.status === filter);
  }), [users, query, filter]);

  const confirmStatus = async () => {
    if (!pendingUser || updating) return;
    const nextStatus = pendingUser.status === 'ACTIVE' ? 'BANNED' : 'ACTIVE';
    setUpdating(true); setStatusError('');
    try {
      await api.put(`/admin/users/${pendingUser.id}/status`, { status: nextStatus });
      setPendingUser(null);
      await loadData();
    } catch (err) {
      setStatusError(err.response?.data?.message || 'Không thể cập nhật trạng thái tài khoản.');
    } finally { setUpdating(false); }
  };

  const online = stats?.onlineUsers || 0;
  const totalUsers = stats?.totalUsers || 0;
  const metrics = [
    { label: 'Người dùng', value: totalUsers, icon: Users, detail: `${stats?.activeUsers || 0} tài khoản hoạt động` },
    { label: 'Đang trực tuyến', value: online, icon: Activity, detail: 'Theo trạng thái realtime' },
    { label: 'Cuộc trò chuyện', value: stats?.totalConversations || 0, icon: MessageSquare, detail: `${stats?.groupConversations || 0} nhóm · ${stats?.directConversations || 0} cá nhân` },
    { label: 'Tin nhắn', value: stats?.totalMessages || 0, icon: Check, detail: `${stats?.bannedUsers || 0} tài khoản bị khóa` },
  ];

  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <div className="admin-brand"><span className="admin-brand-icon"><Cloud size={20} fill="currentColor" /></span><span>Góc Gặp Gỡ</span></div>
      <div className="admin-side-caption">QUẢN TRỊ</div>
      <nav className="admin-nav" aria-label="Điều hướng quản trị">
        <button className={tab === 'overview' ? 'selected' : ''} onClick={() => setTab('overview')}><LayoutDashboard size={18}/>Tổng quan</button>
        <button className={tab === 'connections' ? 'selected' : ''} onClick={() => setTab('connections')}><Cable size={18}/>Kết nối<span className="nav-count">{monitor?.connectionCount || 0}</span></button>
        <button className={tab === 'users' ? 'selected' : ''} onClick={() => setTab('users')}><Users size={18}/>Người dùng<span className="nav-count">{totalUsers}</span></button>
        <button className={tab === 'reports' ? 'selected' : ''} onClick={() => setTab('reports')}><Shield size={18}/>Báo cáo vi phạm</button>
        <button className={tab === 'logs' ? 'selected' : ''} onClick={() => setTab('logs')}><List size={18}/>Nhật ký</button>
      </nav>
      <div className="admin-sidebar-bottom"><span className="admin-status-dot"/> API quản trị sẵn sàng</div>
    </aside>

    <main className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb">Quản trị hệ thống <span>/</span> {{ overview: 'Tổng quan', users: 'Người dùng', connections: 'Kết nối', logs: 'Nhật ký', reports: 'Báo cáo vi phạm' }[tab]}</div>
        <div className="admin-account"><span className="admin-avatar"><UserRound size={17}/></span><span>{user?.fullName || user?.username}</span><span className="admin-role">ADMIN</span><button className="admin-icon-button" title="Đăng xuất" onClick={() => { logout(); navigate('/login'); }}><LogOut size={17}/></button></div>
      </header>

      <div className="admin-content">
        <div className="admin-page-heading">
          <div><p className="admin-eyebrow">BẢNG ĐIỀU KHIỂN</p><h1>{{ overview: 'Tổng quan hệ thống', users: 'Quản lý người dùng', connections: 'Kết nối realtime', logs: 'Nhật ký hoạt động', reports: 'Báo cáo vi phạm' }[tab]}</h1><p className="admin-subtitle">{{ overview: 'Theo dõi tình trạng hoạt động và dữ liệu của Góc Gặp Gỡ.', users: 'Tra cứu và quản lý trạng thái tài khoản thành viên.', connections: 'Theo dõi các phiên WebSocket đang kết nối với backend.', logs: 'Các sự kiện được ghi nhận kể từ lần khởi động backend gần nhất.', reports: 'Xem và xử lý báo cáo do người dùng gửi.' }[tab]}</p></div>
          <button className="admin-refresh" onClick={loadData} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''}/> Làm mới</button>
        </div>

        {error && <div className="admin-error" role="alert">{error}<button onClick={loadData}>Thử lại</button></div>}

        {tab === 'overview' ? <>
          <section className="admin-metrics" aria-label="Chỉ số hệ thống">
            {metrics.map(({ label, value, icon: Icon, detail }, index) => <article className="admin-metric" key={label}>
              <div className={`metric-icon metric-icon-${index}`}><Icon size={19}/></div><div className="metric-copy"><span>{label}</span><strong>{loading ? '—' : Number(value).toLocaleString('vi-VN')}</strong><small>{detail}</small></div>
            </article>)}
          </section>
          <div className="admin-overview-grid">
            <section className="admin-panel admin-traffic-panel"><div className="panel-heading"><div><h2>Trạng thái tài khoản</h2><p>Tỷ lệ trạng thái tài khoản trong hệ thống</p></div><span className="live-pill"><i/> Cập nhật trực tiếp</span></div>
              <div className="traffic-summary"><div><span className="traffic-dot in"/>Đang hoạt động <b>{stats?.activeUsers || 0}</b></div><div><span className="traffic-dot out"/>Đang bị khóa <b>{stats?.bannedUsers || 0}</b></div></div>
              <div className="admin-bars" aria-label="So sánh trạng thái tài khoản"><div className="bar-row"><span>Hoạt động</span><div className="bar-track"><i style={{ width: `${totalUsers ? Math.max(3, (stats?.activeUsers || 0) / totalUsers * 100) : 0}%` }}/></div><b>{stats?.activeUsers || 0}</b></div><div className="bar-row"><span>Bị khóa</span><div className="bar-track locked"><i style={{ width: `${totalUsers ? Math.max(stats?.bannedUsers ? 3 : 0, (stats?.bannedUsers || 0) / totalUsers * 100) : 0}%` }}/></div><b>{stats?.bannedUsers || 0}</b></div></div>
              <div className="admin-panel-foot"><span><ArrowDownLeft size={15}/> Dữ liệu tài khoản</span><span><ArrowUpRight size={15}/> Đồng bộ mỗi 10 giây</span></div>
            </section>
            <section className="admin-panel admin-health-panel"><div className="panel-heading"><div><h2>Tình trạng dịch vụ</h2><p>Trạng thái truy cập API quản trị</p></div><span className="health-icon"><Shield size={20}/></span></div><div className="health-status"><span className="admin-status-dot"/><div><b>{error ? 'Cần kiểm tra kết nối' : 'Đang hoạt động'}</b><small>{error ? 'Không lấy được dữ liệu từ backend' : 'Đã kết nối với backend'}</small></div></div><div className="health-divider"/><div className="health-row"><span>Người dùng trực tuyến</span><b>{online}</b></div><div className="health-row"><span>Tổng cuộc trò chuyện</span><b>{stats?.totalConversations || 0}</b></div><button className="text-link" onClick={() => setTab('users')}>Mở quản lý người dùng <span>→</span></button></section>
          </div>
          <section className="admin-panel admin-recent-panel"><div className="panel-heading"><div><h2>Tài khoản gần đây</h2><p>Danh sách tài khoản mới nhất hiện có</p></div><button className="text-link" onClick={() => setTab('users')}>Xem tất cả <span>→</span></button></div><UsersTable users={users.slice(0, 5)} currentUserId={user?.id} onToggle={(target) => { setStatusError(''); setPendingUser(target); }}/></section>
        </> : tab === 'reports' ? <AdminReportsPanel /> : tab === 'users' ? <section className="admin-panel admin-users-panel">
          <div className="panel-heading users-heading"><div><h2>Tài khoản thành viên</h2><p>{totalUsers} tài khoản · {online} đang trực tuyến · {stats?.bannedUsers || 0} bị khóa</p></div></div>
          <div className="users-toolbar"><label className="admin-search"><Search size={17}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên hoặc tài khoản"/></label><select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Lọc trạng thái"><option value="ALL">Tất cả trạng thái</option><option value="ACTIVE">Hoạt động</option><option value="BANNED">Bị khóa</option></select></div>
          {loading ? <div className="admin-empty">Đang tải danh sách…</div> : filteredUsers.length ? <UsersTable users={filteredUsers} currentUserId={user?.id} onToggle={(target) => { setStatusError(''); setPendingUser(target); }}/> : <div className="admin-empty">Không tìm thấy tài khoản phù hợp.</div>}
        </section> : tab === 'connections' ? <section className="admin-panel admin-users-panel">
          <div className="panel-heading users-heading"><div><h2>Phiên realtime đang hoạt động</h2><p>{monitor?.connectionCount || 0} kết nối WebSocket · Tài khoản có thể mở nhiều phiên</p></div><span className="live-pill"><i/> Trực tiếp</span></div>
          <div className="admin-connection-note"><Radio size={16}/> Backend {monitor?.protocol || 'HTTP + WebSocket'} · cổng {monitor?.port ?? '—'} · danh sách dưới đây là phiên WebSocket còn kết nối.</div>
          {loading ? <div className="admin-empty">Đang tải phiên kết nối…</div> : (monitor?.connections || []).length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Tài khoản</th><th>Mã phiên</th><th>Kết nối từ</th><th>Trạng thái</th></tr></thead><tbody>{monitor.connections.map((item) => <tr key={item.sessionId}><td><div className="table-user"><span className="admin-avatar"><UserRound size={16}/></span><span><b>{item.username}</b><small>ID {item.userId}</small></span></div></td><td><code className="session-code">{item.sessionId}</code></td><td>{formatDateTime(item.connectedAt)}</td><td><span className="online-state is-online"><i/>Đang kết nối</span></td></tr>)}</tbody></table></div> : <div className="admin-empty">Hiện không có phiên WebSocket nào đang kết nối.</div>}
        </section> : <section className="admin-panel admin-users-panel">
          <div className="panel-heading users-heading"><div><h2>Sự kiện gần đây</h2><p>Tối đa 500 sự kiện trong bộ nhớ · Nhật ký được làm mới cùng trang</p></div><select className="log-filter" value={logType} onChange={(event) => setLogType(event.target.value)} aria-label="Lọc sự kiện"><option value="ALL">Tất cả sự kiện</option><option value="CONNECT">Kết nối</option><option value="DISCONNECT">Ngắt kết nối</option><option value="MESSAGE">Tin nhắn</option><option value="ADMIN">Quản trị</option><option value="SYSTEM">Hệ thống</option></select></div>
          {loading ? <div className="admin-empty">Đang tải nhật ký…</div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Thời gian</th><th>Loại</th><th>Nội dung sự kiện</th><th>Mã phiên</th></tr></thead><tbody>{(monitor?.events || []).filter((item) => logType === 'ALL' || item.type === logType).map((item, index) => <tr key={`${item.time}-${index}`}><td>{formatDateTime(item.time)}</td><td><span className={`event-tag event-${item.type.toLowerCase()}`}>{eventLabel(item.type)}</span></td><td>{item.message}</td><td><code className="session-code">{item.sessionId || '—'}</code></td></tr>)}</tbody></table>{!(monitor?.events || []).filter((item) => logType === 'ALL' || item.type === logType).length && <div className="admin-empty">Chưa có sự kiện thuộc bộ lọc này.</div>}</div>}
          <div className="admin-log-foot"><Clock3 size={14}/> Backend chạy từ {monitor?.startedAt ? formatDateTime(monitor.startedAt) : '—'} · uptime {formatUptime(monitor?.uptimeSeconds)}</div>
        </section>}
        <footer className="admin-footer"><span>Góc Gặp Gỡ · Khu vực quản trị</span><span>Dữ liệu được tải từ backend ứng dụng</span></footer>
      </div>
    </main>
    {pendingUser && <ModalDialog title={pendingUser.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'} onClose={() => { if (!updating) setPendingUser(null); }}><p>Bạn có chắc muốn {pendingUser.status === 'ACTIVE' ? 'khóa' : 'mở khóa'} tài khoản @{pendingUser.username}?</p>{statusError && <p className="profile-feedback is-error" role="alert">{statusError}</p>}<div className="profile-note-footer"><button type="button" className="profile-secondary" disabled={updating} onClick={() => setPendingUser(null)}>Hủy</button><button type="button" className="profile-primary" disabled={updating} onClick={confirmStatus}>{updating ? 'Đang cập nhật…' : pendingUser.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}</button></div></ModalDialog>}
  </div>;
}

function UsersTable({ users, currentUserId, onToggle }) {
  if (!users.length) return <div className="admin-empty">Chưa có tài khoản nào.</div>;
  return <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Trạng thái</th><th>Kết nối</th><th className="align-right">Thao tác</th></tr></thead><tbody>{users.map((item) => <tr key={item.id}>
    <td><div className="table-user"><img src={backendResourceUrl(item.avatarUrl) || '/images/goc-gap-go-logo.svg'} alt=""/><span><b>{item.fullName || item.username}</b><small>@{item.username}</small></span></div></td>
    <td><span className={`role-tag ${item.role === 'ROLE_ADMIN' ? 'role-admin' : ''}`}>{item.role === 'ROLE_ADMIN' ? 'Quản trị' : 'Thành viên'}</span></td>
    <td><span className={`state-tag ${item.status === 'ACTIVE' ? 'state-active' : 'state-banned'}`}><i/>{item.status === 'ACTIVE' ? 'Hoạt động' : 'Bị khóa'}</span></td>
    <td><span className={`online-state ${item.online ? 'is-online' : ''}`}><i/>{item.online ? 'Trực tuyến' : 'Ngoại tuyến'}</span></td>
    <td className="align-right">{item.id !== currentUserId && item.role !== 'ROLE_ADMIN' && <button className={`user-action ${item.status === 'ACTIVE' ? 'action-lock' : 'action-unlock'}`} onClick={() => onToggle(item)}>{item.status === 'ACTIVE' ? <><UserRoundX size={15}/> Khóa</> : <><UserRoundCheck size={15}/> Mở khóa</>}</button>}</td>
  </tr>)}</tbody></table></div>;
}

function formatDateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium' }).format(new Date(value));
}

function formatUptime(value = 0) {
  const seconds = Number(value) || 0;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days ? `${days} ngày ` : ''}${hours} giờ ${minutes} phút`;
}

function eventLabel(type) {
  return ({ SYSTEM: 'Hệ thống', CONNECT: 'Kết nối', DISCONNECT: 'Ngắt kết nối', MESSAGE: 'Tin nhắn', ADMIN: 'Quản trị' })[type] || type;
}
