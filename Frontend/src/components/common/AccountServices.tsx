import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/httpClient';
import type { ApiEnvelope } from '../../api/bookApi';

export type AddressFields = { recipientName: string; recipientPhone: string; shippingAddress: string; isDefault: boolean };
export type Address = AddressFields & { id: number };
const blank = { recipientName: '', recipientPhone: '', shippingAddress: '', isDefault: false };
type Contact = { id: number; subject: string; message: string; status: string; reply: string | null };
const statuses: Record<string, string> = { NEW: 'Mới', IN_PROGRESS: 'Đang xử lý', RESOLVED: 'Đã xử lý' };

export function Addresses() {
  const [rows, setRows] = useState<Address[]>([]);
  const [editing, setEditing] = useState<number>();
  const [form, setForm] = useState<AddressFields>(blank);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(true);
  async function load(signal?: AbortSignal) {
    const { data } = await api.get<ApiEnvelope<Address[]>>('/addresses', { signal });
    if (!signal?.aborted) setRows(data.data);
  }
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).catch(() => { if (!controller.signal.aborted) setNotice('Không tải được địa chỉ.'); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, []);
  function reset() { setEditing(undefined); setForm(blank); }
  async function mutate(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); reset(); await load(); setNotice('Đã cập nhật địa chỉ.'); }
    catch { setNotice('Không cập nhật được địa chỉ.'); }
    finally { setBusy(false); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void mutate(() => editing ? api.put(`/addresses/${editing}`, form) : api.post('/addresses', form));
  }
  return <section style={{ marginBlock: 24 }}>
    <h2>Địa chỉ giao hàng</h2>
    {rows.map(({ id, ...fields }) => <article key={id} style={{ marginBlock: 12 }}>
      <p>{fields.recipientName} · {fields.recipientPhone} · {fields.shippingAddress} {fields.isDefault && <strong>· Mặc định</strong>}</p>
      <button type="button" disabled={busy} onClick={() => { setEditing(id); setForm(fields); }}>Sửa địa chỉ</button>{' '}
      {!fields.isDefault && <button type="button" disabled={busy} onClick={() => mutate(() => api.put(`/addresses/${id}`, { ...fields, isDefault: true }))}>Đặt mặc định</button>}{' '}
      <button type="button" disabled={busy} onClick={() => mutate(() => api.delete(`/addresses/${id}`))}>Xóa địa chỉ</button>
    </article>)}
    <form onSubmit={submit} style={{ display: 'grid', gap: 6, maxWidth: 550 }}>
      <label>Người nhận <input value={form.recipientName} onChange={e => setForm({ ...form, recipientName: e.target.value })} required minLength={2} maxLength={191} /></label>
      <label>Điện thoại nhận hàng <input value={form.recipientPhone} onChange={e => setForm({ ...form, recipientPhone: e.target.value })} type="tel" required pattern="0[0-9]{9}" /></label>
      <label>Địa chỉ nhận <input value={form.shippingAddress} onChange={e => setForm({ ...form, shippingAddress: e.target.value })} required minLength={5} maxLength={191} /></label>
      <label><input type="checkbox" checked={form.isDefault} onChange={e => setForm({ ...form, isDefault: e.target.checked })} /> Địa chỉ mặc định</label>
      <div><button disabled={busy}>{editing ? 'Lưu địa chỉ' : 'Thêm địa chỉ'}</button>{' '}{editing && <button type="button" onClick={reset}>Hủy sửa</button>}</div>
    </form>
    {notice && <p role="status">{notice}</p>}
  </section>;
}

export function CustomerContacts() {
  const [rows, setRows] = useState<Contact[]>([]);
  const [more, setMore] = useState<number>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(true);
  async function load(before?: number, signal?: AbortSignal) {
    setBusy(true);
    setError(false);
    try {
      const { data } = await api.get<ApiEnvelope<Contact[]>>('/contact/mine', { params: { before }, signal });
      if (signal?.aborted) return;
      setRows(old => before ? [...old, ...data.data] : data.data);
      setMore(data.data.length === 30 ? data.data.at(-1)?.id : undefined);
    } catch { if (!signal?.aborted) setError(true); }
    finally { if (!signal?.aborted) setBusy(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    void load(undefined, controller.signal);
    return () => controller.abort();
  }, []);
  return <section style={{ marginBlock: 24 }}>
    <h2>Liên hệ của tôi</h2>
    <Link to="/contact">Gửi liên hệ</Link>
    {busy && <p role="status">Đang tải liên hệ…</p>}
    {error && <p role="alert">Không tải được liên hệ. <button onClick={() => load()}>Tải lại</button></p>}
    {!busy && !error && !rows.length && <p>Bạn chưa gửi liên hệ khi đăng nhập.</p>}
    {rows.map(row => <article key={row.id} style={{ marginBlock: 14, overflowWrap: 'anywhere' }}>
      <h3>{row.subject} · {statuses[row.status]}</h3><p style={{ whiteSpace: 'pre-wrap' }}>{row.message}</p>
      {row.reply && <p style={{ whiteSpace: 'pre-wrap' }}><strong>Phản hồi của BookStore</strong><br />{row.reply}</p>}
    </article>)}
    {more && <button disabled={busy} onClick={() => load(more)}>Xem thêm liên hệ</button>}
  </section>;
}
