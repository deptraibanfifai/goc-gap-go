import React, { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { loadGoogleIdentity } from '../services/googleIdentity';
import { googleOriginIssue, validGoogleClientId } from '../utils/originReadiness';

export default function GoogleSignIn({ onCredential, disabled }) {
  const container = useRef(null), callback = useRef(onCredential);
  callback.current = onCredential;
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [details, setDetails] = useState(false);
  const [clientSource, setClientSource] = useState('');
  const [activeClientId, setActiveClientId] = useState('');
  useEffect(() => {
    let cancelled = false;
    setError(''); setLoading(true);
    container.current?.replaceChildren();
    const run = async () => {
      const problem = googleOriginIssue(window.location);
      if (problem) throw new Error(problem);
      let clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
      let config;
      try { config = (await api.get('/auth/google/config', { timeout: 10000 })).data; }
      catch (failure) {
        if (failure.message?.includes('VITE_API_BASE_URL')) throw failure;
        if (failure.response?.status !== 404 && failure.response?.status !== 405)
          throw new Error('Không đọc được cấu hình Google từ backend. Kiểm tra backend và proxy /api.');
      }
      // The backend verifies the token: its public client ID is the source of truth.
      if (typeof config?.enabled === 'boolean') {
        if (!config.enabled) throw new Error('Backend chưa có GOOGLE_CLIENT_ID hợp lệ. Hãy đặt Web application Client ID trong Run Configuration rồi khởi động lại backend.');
        clientId = config.clientId;
        if (!cancelled) setClientSource('Client ID lấy từ backend');
      } else if (!cancelled) setClientSource('Client ID lấy từ frontend');
      if (!cancelled) setActiveClientId(clientId || '');
      if (!validGoogleClientId(clientId)) throw new Error('Thiếu Google Web Client ID hợp lệ. Cần cùng Client ID giữa frontend và backend.');
      if (cancelled) return;
      const google = await loadGoogleIdentity();
      if (cancelled || !container.current) return;
      container.current.replaceChildren();
      google.initialize({ client_id: clientId, auto_select: false,
        callback: ({ credential }) => { if (!cancelled && credential) callback.current(credential); } });
      google.renderButton(container.current, { type: 'standard', theme: 'outline', size: 'large',
        text: 'continue_with', shape: 'pill', width: Math.max(200, Math.min(container.current.clientWidth || 320, 350)) });
    };
    run().catch(failure => { if (!cancelled) setError(failure.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [retry]);
  return <div className="google-signin google-signin-v2">
    {loading && <p className="auth-hint" role="status">Đang chuẩn bị đăng nhập Google…</p>}
    <div ref={container} aria-busy={loading} style={{ width: '100%', display: error ? 'none' : 'flex', justifyContent: 'center', opacity: disabled ? .5 : 1, pointerEvents: disabled ? 'none' : 'auto' }} />
    {error && <div className="google-config-error" role="alert"><p>{error}</p><button type="button" disabled={disabled || loading} onClick={() => setRetry(value => value + 1)}>Thử lại</button></div>}
    <button type="button" className="google-config-toggle" aria-expanded={details} onClick={() => setDetails(value => !value)}>Thông tin cấu hình Google</button>
    {details && <div className="google-config-help">
      <p>Địa chỉ hiện tại: <code>{window.location.origin}</code></p>
      <p>{clientSource}</p><p>Web Client ID: <code>{activeClientId || 'Chưa có'}</code></p>
      <p>Trong Google Cloud → Google Auth Platform → Clients, chọn loại Web application và thêm chính xác origin ở trên vào Authorized JavaScript origins. Khi chạy localhost, thêm cả <code>http://localhost</code> và <code>http://localhost:5174</code>.</p>
      <p>Nếu Google báo <strong>access_denied</strong> hoặc ứng dụng chưa được xác minh: kiểm tra Audience/Test users và chính sách tài khoản tổ chức. Nếu báo <strong>invalid_client</strong>: kiểm tra Web Client ID. Nếu báo <strong>origin_mismatch</strong>: kiểm tra lại origin.</p>
    </div>}
  </div>;
}
