import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import './AuthGlass.css';
import MailSetupNotice from '../components/MailSetupNotice';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState('request');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      if (step === 'request') {
        const { data } = await api.post('/auth/password/forgot', { email });
        setMessage(data.message); setStep('confirm');
      } else {
        const { data } = await api.post('/auth/password/reset', { email, code, password });
        setMessage(data.message); setStep('done');
      }
    } catch (failure) { setError(failure.response?.data?.message || 'Không xử lý được yêu cầu.'); }
    finally { setBusy(false); }
  };
  return <div className="auth-scene"><div className="auth-glass">
    <h1 className="text-2xl font-bold text-slate-800 mb-3">Quên mật khẩu</h1>
    <p className="text-sm text-slate-500 mb-5">Nhập email đã đăng ký để nhận mã đổi mật khẩu. Tài khoản demo chưa có email cần bổ sung email trước.</p>
    <MailSetupNotice />
    {message && <p role="status" className="mb-4 text-emerald-700">{message}</p>}
    {error && <p role="alert" className="mb-4 text-rose-600">{error}</p>}
    {step !== 'done' && <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm">Email<input type="email" required value={email} onChange={event => setEmail(event.target.value)} disabled={step === 'confirm'} className="w-full p-3 rounded-xl border mt-1" /></label>
      {step === 'confirm' && <><label className="block text-sm">Mã 6 số<input required inputMode="numeric" pattern="[0-9]{6}" value={code} onChange={event => setCode(event.target.value)} className="w-full p-3 rounded-xl border mt-1" /></label><label className="block text-sm">Mật khẩu mới<input type="password" required minLength={8} maxLength={72} value={password} onChange={event => setPassword(event.target.value)} className="w-full p-3 rounded-xl border mt-1" /></label></>}
      <button className="w-full p-3 rounded-xl bg-[#57C6AC] hover:bg-[#318F79] text-white" disabled={busy}>{busy ? 'Đang xử lý...' : step === 'request' ? 'Gửi mã' : 'Đổi mật khẩu'}</button>
    </form>}
    <Link className="block text-center mt-5 text-[#57C6AC]" to="/login">Về trang đăng nhập</Link>
  </div></div>;
}
