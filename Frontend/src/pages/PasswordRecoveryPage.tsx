import './AuthPages.css';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { api } from '../api/httpClient';
import { newPasswordError } from '../api/passwordPolicy';
import { Button, Input } from '../components/ui';
import { toast } from '../components/ui/Toast';

function RequestLinkForm() {
  const { state } = useLocation();
  const [email, setEmail] = useState(typeof state?.email === 'string' ? state.email : '');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch {
      // The API client displays the safe server message.
    } finally {
      setBusy(false);
    }
  }

  if (sent) return <p className="recovery-feedback" role="status">
    Nếu email đủ điều kiện, bạn sẽ nhận được liên kết đặt lại mật khẩu. Hãy kiểm tra cả thư mục thư rác.
  </p>;

  return <form onSubmit={submit}>
    <Input label="Email tài khoản" type="email" autoComplete="email" maxLength={191} required value={email}
      onChange={event => setEmail(event.target.value)} leftIcon={<Mail size={16} />} />
    <Button type="submit" fullWidth loading={busy}>{busy ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}</Button>
  </form>;
}

function ResetPasswordForm() {
  const { hash } = useLocation();
  const token = hash.slice(1);
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const message = newPasswordError(newPassword) ?? (newPassword !== confirmation ? 'Hai mật khẩu chưa khớp.' : undefined);
    setError(message);
    if (message) return;

    setBusy(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast.success('Đã đặt lại mật khẩu. Bạn có thể đăng nhập bằng mật khẩu mới.');
      navigate('/login', { replace: true });
    } catch {
      // The API client displays the safe server message.
    } finally {
      setBusy(false);
    }
  }

  if (!token) return <p role="alert" className="auth-form-error">Liên kết đặt lại mật khẩu còn thiếu hoặc không hợp lệ.</p>;

  return <form onSubmit={submit}>
    <Input label="Mật khẩu mới" type="password" autoComplete="new-password" required value={newPassword}
      onChange={event => setNewPassword(event.target.value)} leftIcon={<Lock size={16} />} />
    <Input label="Nhập lại mật khẩu mới" type="password" autoComplete="new-password" required value={confirmation}
      onChange={event => setConfirmation(event.target.value)} leftIcon={<Lock size={16} />} />
    {error && <p role="alert" className="auth-form-error">{error}</p>}
    <Button type="submit" fullWidth loading={busy}>{busy ? 'Đang lưu…' : 'Lưu mật khẩu mới'}</Button>
  </form>;
}

export default function PasswordRecoveryPage({ mode }: { mode: 'request' | 'reset' }) {
  const requesting = mode === 'request';
  return <main className="auth-page recovery-page">
    <section className="auth-card recovery-card" aria-labelledby="recovery-heading">
      <h1 id="recovery-heading">{requesting ? 'Quên mật khẩu' : 'Đặt lại mật khẩu'}</h1>
      <p className="auth-caption">{requesting
        ? 'Nhập email tài khoản BookStore để yêu cầu liên kết đặt lại mật khẩu.'
        : 'Đặt mật khẩu mới cho tài khoản BookStore của bạn.'}</p>
      {requesting ? <RequestLinkForm /> : <ResetPasswordForm />}
      <nav className="auth-switch recovery-links" aria-label="Khôi phục tài khoản">
        {!requesting && <Link to="/forgot-password">Yêu cầu liên kết mới</Link>}
        <Link to="/login">Quay lại đăng nhập</Link>
      </nav>
    </section>
  </main>;
}
