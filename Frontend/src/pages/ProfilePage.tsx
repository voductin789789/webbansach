import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Addresses, CustomerContacts } from '../components/common/AccountServices';
import { api } from '../api/httpClient';
import type { ApiEnvelope } from '../api/bookApi';
import PasswordForm from '../components/common/PasswordForm';
import OrderPurchaseMenu from '../components/orders/OrderPurchaseMenu';
import { toast } from '../components/ui/Toast';
import { useAuth } from '../providers/AuthProvider';

type Profile = { name: string; phone: string | null; address: string | null };

export default function ProfilePage() {
  const { user, session, updateUser, isAdmin } = useAuth();
  const [profile, setProfile] = useState({ name: '', phone: '', address: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.get<ApiEnvelope<Profile>>('/auth/me', { signal: controller.signal, bookstoreSession: session })
      .then(({ data: { data } }) => setProfile({ name: data.name, phone: data.phone ?? '', address: data.address ?? '' }))
      .catch(() => { if (!controller.signal.aborted) setError('Không thể tải thông tin cá nhân.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [session, version]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || loading || error) return;
    setBusy(true);
    try {
      const { data: { data } } = await api.put<ApiEnvelope<Profile>>('/auth/profile', profile, { bookstoreSession: session });
      updateUser({ name: data.name, phone: data.phone ?? '', address: data.address ?? '' });
      toast.success('Đã lưu hồ sơ');
    } catch {
      toast.error('Không thể lưu hồ sơ');
    } finally {
      setBusy(false);
    }
  }

  return <div className="container" style={{ maxWidth: 1050, padding: '40px 16px' }}>
    <h1>Thông tin tài khoản</h1>
    <OrderPurchaseMenu />
    {!isAdmin && <p><Link to="/wishlist">Sách yêu thích</Link></p>}
    {!isAdmin && <><Addresses key={user?.id} /><CustomerContacts key={user?.email} /></>}
    <h2 style={{ fontSize: 20, marginBottom: 14 }}>Thông tin cá nhân</h2>
    <p style={{ marginBottom: 16, color: '#64748b' }}>Email: {user?.email}</p>
    {loading ? <p role="status">Đang tải thông tin cá nhân…</p>
      : error ? <div><p role="alert">{error}</p><button onClick={() => setVersion(value => value + 1)}>Thử lại</button></div>
      : <form className="profile-details-form" onSubmit={submit} style={{
        display: 'grid', gap: 14, maxWidth: 620, background: '#fff', border: '1px solid #e6edf3', padding: 24, borderRadius: 16,
      }}>
        <input required aria-label="Họ tên" placeholder="Họ tên" value={profile.name}
          onChange={event => setProfile({ ...profile, name: event.target.value })} />
        <input aria-label="Số điện thoại" placeholder="Số điện thoại" value={profile.phone}
          onChange={event => setProfile({ ...profile, phone: event.target.value })} />
        <input aria-label="Địa chỉ" placeholder="Địa chỉ" value={profile.address}
          onChange={event => setProfile({ ...profile, address: event.target.value })} />
        <button style={{ border: 0, borderRadius: 10, background: '#e65a47', color: 'white', padding: 13, fontWeight: 700, cursor: 'pointer' }}
          disabled={busy}>Lưu thay đổi</button>
      </form>}
    <PasswordForm />
  </div>;
}
