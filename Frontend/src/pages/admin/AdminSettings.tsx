import { useEffect, useState } from 'react';
import { api } from '../../api/httpClient';
import { ApiEnvelope } from '../../api/bookApi';
import './AdminDashboard.css';

type Category = { id: number; name: string; isActive: boolean };

export default function AdminSettings() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get<ApiEnvelope<Category[]>>('/categories/admin', { signal: controller.signal })
      .then(({ data }) => setCategories(data.data))
      .catch(() => { if (!controller.signal.aborted) setError('Không thể tải cài đặt danh mục.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function toggle(category: Category) {
    const isActive = !category.isActive;
    if (busy !== null || !window.confirm(`${isActive ? 'Mở bán' : 'Tạm ẩn'} danh mục ${category.name}?`)) return;
    setBusy(category.id);
    try {
      const { data } = await api.patch<ApiEnvelope<Category>>(`/categories/${category.id}/status`, { isActive });
      setCategories(previous => previous.map(item => item.id === category.id ? data.data : item));
    } catch {
      // The API interceptor displays the error.
    } finally { setBusy(null); }
  }

  return <div className="admin-dashboard">
    <div className="admin-dashboard-heading"><div><h1>Cài đặt cửa hàng</h1></div></div>
    <div className="admin-dashboard-columns">
      <section className="admin-surface admin-workbox">
        <h2>Danh mục trên cửa hàng</h2>
        <p>Tạm ẩn danh mục cũng tạm ngừng bán sách trong danh mục đó.</p>
        {loading ? <p role="status">Đang tải cài đặt…</p> : error ? <p role="alert">{error}</p>
          : categories.length === 0 ? <p>Chưa có danh mục.</p>
          : <ul>{categories.map(category => <li key={category.id}>
            <span>{category.name} · {category.isActive ? 'Đang hiển thị' : 'Đã ẩn'}</span>{' '}
            <button disabled={busy !== null} onClick={() => void toggle(category)}>{category.isActive ? 'Tạm ẩn' : 'Hiển thị'}</button>
          </li>)}</ul>}
      </section>
      <section className="admin-surface admin-workbox">
        <h2>Thanh toán</h2><p>Thanh toán khi nhận hàng (COD).</p>
      </section>
    </div>
  </div>;
}
