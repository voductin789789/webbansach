import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/httpClient';
import { isCurrentSession } from '../../api/session';
import { newPasswordError, passwordFitsBcrypt } from '../../api/passwordPolicy';
import { useAuth } from '../../providers/AuthProvider';
import { toast } from '../ui/Toast';

export default function PasswordForm() {
  const { session, clearCurrentSession } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !isCurrentSession(session)) return;
    const message = !passwordFitsBcrypt(currentPassword)
      ? 'Mật khẩu tối đa 72 byte UTF-8.'
      : newPasswordError(newPassword);
    setError(message);
    if (message) return;
    setBusy(true);
    try {
      await api.put('/auth/password', { currentPassword, newPassword }, { bookstoreSession: session });
      if (!isCurrentSession(session)) return;
      clearCurrentSession();
      toast.success('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
      navigate('/login', { replace: true });
    } catch {
      // API interceptor displays the safe server response.
    } finally {
      setBusy(false);
    }
  }

  return <details style={{ marginTop: 24 }}>
    <summary>Đổi mật khẩu</summary>
    <form onSubmit={submit} style={{ display: 'grid', gap: 12, maxWidth: 440, marginTop: 12 }}>
      <label>Mật khẩu hiện tại <input required type="password" autoComplete="current-password"
        value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></label>
      <label>Mật khẩu mới <input required type="password" autoComplete="new-password"
        value={newPassword} onChange={event => setNewPassword(event.target.value)} /></label>
      <p>Đổi mật khẩu sẽ kết thúc các phiên đang đăng nhập.</p>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} type="submit">Lưu mật khẩu mới</button>
    </form>
  </details>;
}
