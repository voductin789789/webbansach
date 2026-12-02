import './AuthPages.css';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { isAxiosError } from 'axios';

import { api } from '../api/httpClient';
import { newPasswordError } from '../api/passwordPolicy';
import { Button, Input } from '../components/ui';

export default function PasswordRecoveryPage() {
  const location = useLocation();

  return <RecoveryForm key={location.key} />;
}

function RecoveryForm() {
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    typeof location.state?.email === 'string'
      ? location.state.email
      : ''
  );
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submitting = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (submitting.current) return;

    setError('');

    if (!email.trim()) {
      setError('Vui lòng nhập email.');
      return;
    }

    const passwordError = newPasswordError(newPassword);

    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (newPassword !== confirmation) {
      setError('Hai mật khẩu không khớp.');
      return;
    }

    submitting.current = true;
    setBusy(true);

    try {
      // Lưu mật khẩu mới thẳng vào database.
      await api.post('/auth/forgot-password-direct', {
        email: email.trim().toLowerCase(),
        newPassword,
        confirmPassword: confirmation,
      });

      // Xong thì quay về trang đăng nhập để đăng nhập bằng mật khẩu mới.
      navigate('/login', {
        replace: true,
        state: { email: email.trim().toLowerCase() },
      });
    } catch (err) {
      if (
        isAxiosError(err) &&
        typeof err.response?.data?.message === 'string'
      ) {
        setError(err.response.data.message);
      } else {
        setError('Không thể hoàn thành yêu cầu. Vui lòng thử lại.');
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="auth-page recovery-page">
      <section className="auth-card recovery-card">
        <h1>Quên mật khẩu</h1>

        <p className="auth-caption">
          Nhập email và mật khẩu mới của bạn.
        </p>

        <form onSubmit={submit}>
          <Input
            label="Email tài khoản"
            type="email"
            autoComplete="email"
            required
            maxLength={191}
            disabled={busy}
            value={email}
            onChange={e => setEmail(e.target.value)}
            leftIcon={<Mail size={16} />}
          />

          <Input
            label="Mật khẩu mới"
            type="password"
            autoComplete="new-password"
            placeholder="Ít nhất 8 ký tự"
            required
            disabled={busy}
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            leftIcon={<Lock size={16} />}
          />

          <Input
            label="Xác nhận mật khẩu mới"
            type="password"
            autoComplete="new-password"
            required
            disabled={busy}
            value={confirmation}
            onChange={e => setConfirmation(e.target.value)}
            leftIcon={<Lock size={16} />}
          />

          {error && (
            <p role="alert" className="auth-form-error">
              {error}
            </p>
          )}

          <Button type="submit" fullWidth disabled={busy}>
            {busy ? 'Đang xử lý...' : 'Xác nhận'}
          </Button>
        </form>

        <nav className="auth-switch recovery-links">
          <Link to="/login">Quay lại đăng nhập</Link>
        </nav>
      </section>
    </main>
  );
}
