import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, User, AlertCircle, ArrowRight } from 'lucide-react';
import GoogleSignIn from '../components/GoogleSignIn';
import './AuthGlass.css';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login, googleLogin, loading } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Vui lòng điền đầy đủ tài khoản và mật khẩu');
      return;
    }

    setError('');
    const res = await login(username, password);
    if (res.success) {
      navigate(res.user?.role === 'ROLE_ADMIN' ? '/admin' : '/', { replace: true });
    } else {
      setError(res.message);
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    const res = await googleLogin(credential);
    if (res.success) navigate(res.user?.role === 'ROLE_ADMIN' ? '/admin' : '/', { replace: true });
    else setError(res.message);
  };

  return (
    <div className="auth-scene">
      <div className="auth-glass auth-card">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="auth-logo">
            <img src="/images/goc-gap-go-logo.svg" className="w-14 h-14 rounded-2xl" alt="" />
          </div>
          <p className="auth-eyebrow">GÓC GẶP GỠ</p>
          <h1 className="text-2xl font-bold text-slate-800">Chào mừng trở lại</h1>
          <p className="text-xs text-slate-500 mt-1">Đăng nhập để kết nối với cộng đồng của bạn</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="auth-label text-xs font-semibold text-slate-700 block mb-1">Email hoặc tên đăng nhập</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Email hoặc username..."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="auth-input w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="auth-label text-xs font-semibold text-slate-700 block mb-1">Mật khẩu</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                placeholder="Nhập mật khẩu..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="auth-input w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="auth-submit w-full py-2.5 text-white text-xs font-bold rounded-xl transition flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <span>{loading ? 'Đang đăng nhập...' : 'Đăng nhập'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <Link to="/forgot-password" className="block text-right mt-3 text-xs font-semibold text-[#c65a20] hover:underline">Quên mật khẩu?</Link>


        <div className="mt-3"><GoogleSignIn onCredential={handleGoogle} disabled={loading} /></div>

        <div className="auth-demo">
          <p className="auth-demo-title">Tài khoản demo</p>
          <div className="auth-demo-grid">
            <button type="button" disabled={loading} onClick={() => { setUsername('sinhvien1'); setPassword('password123'); }}>
              <strong>Người dùng 1</strong><span>sinhvien1</span>
            </button>
            <button type="button" disabled={loading} onClick={() => { setUsername('sinhvien2'); setPassword('password123'); }}>
              <strong>Người dùng 2</strong><span>sinhvien2</span>
            </button>
            <button type="button" disabled={loading} onClick={() => { setUsername('admin'); setPassword('password123'); }}>
              <strong>Quản trị viên</strong><span>admin</span>
            </button>
          </div>
          <p className="auth-demo-hint">Chọn tài khoản để điền nhanh thông tin đăng nhập.</p>
        </div>

        {/* Link to Register */}
        <p className="text-center text-xs text-slate-500 mt-6">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="auth-link font-bold hover:underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
