import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/httpClient';
import { fetchBooks, type ApiEnvelope, type BookReview } from '../../api/bookApi';
import type { Book } from '../../types';

function useRows<T extends { id: number }>(path: string, limit: number, filter = {}) {
  const [rows, setRows] = useState<T[]>([]);
  const [before, setBefore] = useState<number>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const query = JSON.stringify(filter);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    if (!before) setRows([]);
    api.get<ApiEnvelope<T[]>>(path, { params: { ...JSON.parse(query), before }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRows(data.data); })
      .catch(() => { if (!controller.signal.aborted) setError('Không tải được dữ liệu.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path, before, query, revision]);

  return { rows, setRows, loading, error,
    refresh: () => { setBefore(undefined); setRevision(value => value + 1); },
    pager: <p>
      {error && <span role="alert">{error} </span>}
      {loading && <span role="status">Đang tải… </span>}
      {!loading && !error && !rows.length && <span>Không có bản ghi. </span>}
      <button onClick={() => { setBefore(undefined); setRevision(value => value + 1); }} disabled={loading}>Tải trang đầu</button>{' '}
      <button onClick={() => setBefore(rows.at(-1)?.id)} disabled={loading || rows.length < limit}>Trang sau</button>
    </p>,
  };
}

type ManagedReview = BookReview & { isHidden: boolean; book: { title: string } };

export function AdminReviews() {
  const { rows, setRows, pager } = useRows<ManagedReview>('/admin/reviews', 50);
  const [pending, setPending] = useState<number>();
  const [notice, setNotice] = useState('');
  async function moderate(row: ManagedReview) {
    setPending(row.id);
    setNotice('');
    try {
      await api.patch(`/admin/reviews/${row.id}`, { isHidden: !row.isHidden });
      setRows(previous => previous.map(item => item.id === row.id ? { ...item, isHidden: !row.isHidden } : item));
      setNotice('Đã cập nhật đánh giá.');
    } catch { setNotice('Không cập nhật được đánh giá.'); }
    finally { setPending(undefined); }
  }
  return <section><h1>Quản lý đánh giá</h1>
    {notice && <p role="status">{notice}</p>}
    {rows.map(row => <article key={row.id} style={{ marginBlock: 16 }}>
      <strong>{row.book.title} · {row.user.name} · {row.rating}/5</strong>
      {row.comment && <p style={{ overflowWrap: 'anywhere' }}>{row.comment}</p>}
      <button disabled={pending !== undefined} onClick={() => moderate(row)}>{row.isHidden ? 'Hiện đánh giá' : 'Ẩn đánh giá'}</button>
    </article>)}
    {pager}
  </section>;
}

const categories = { GENERAL: 'Chung', SALES: 'Tư vấn', ORDER: 'Đơn hàng', PRODUCT: 'Sản phẩm', FEEDBACK: 'Góp ý' };
const statuses = { NEW: 'Mới', IN_PROGRESS: 'Đang xử lý', RESOLVED: 'Đã xử lý' };
type Contact = { id: number; version: number; name: string; email: string; subject: string; message: string;
  category: keyof typeof categories; status: keyof typeof statuses; reply: string | null; customerId: number | null;
  notification?: 'ACCEPTED' | 'UNAVAILABLE' | 'UNCONFIRMED' | 'NOT_REQUESTED' };

function ContactEditor({ contact, onChange }: { contact: Contact; onChange: (value: Contact) => void }) {
  const [category, setCategory] = useState(contact.category);
  const [status, setStatus] = useState(contact.status);
  const [reply, setReply] = useState('');
  const [notifyEmail, setNotifyEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function save(event: FormEvent, send: boolean) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    const path = `/admin/contacts/${contact.id}`;
    try {
      const { data } = send
        ? await api.post<ApiEnvelope<Contact>>(`${path}/reply`, { version: contact.version, reply, notifyEmail })
        : await api.patch<ApiEnvelope<Contact>>(path, { version: contact.version, category, status });
      onChange(data.data);
      setStatus(data.data.status);
      const notifications = { ACCEPTED: ' Dịch vụ email đã tiếp nhận.', UNAVAILABLE: ' Email chưa cấu hình.',
        UNCONFIRMED: ' Dịch vụ email chưa xác nhận.', NOT_REQUESTED: '' };
      setNotice(send ? 'Đã lưu phản hồi.' + (data.data.notification ? notifications[data.data.notification] : '') : 'Đã cập nhật liên hệ.');
    } catch { setNotice('Chưa lưu được thao tác. Kiểm tra thông báo lỗi.'); }
    finally { setBusy(false); }
  }
  return <article style={{ marginBlock: 16, overflowWrap: 'anywhere' }}>
    <h2>{contact.subject}</h2>
    <p>{contact.name} · {contact.email}</p><p style={{ whiteSpace: 'pre-wrap' }}>{contact.message}</p>
    <form onSubmit={event => save(event, false)}>
      <label>Phân loại <select value={category} onChange={event => setCategory(event.target.value as Contact['category'])}>
        {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>{' '}
      <label>Trạng thái <select value={status} onChange={event => setStatus(event.target.value as Contact['status'])}>
        {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>{' '}
      <button disabled={busy}>Lưu liên hệ</button>
    </form>
    {!contact.customerId && <p>Liên hệ khách vãng lai, không có tài khoản nhận phản hồi.</p>}
    {contact.reply ? <p style={{ whiteSpace: 'pre-wrap' }}>Phản hồi đã lưu: {contact.reply}</p>
      : <form onSubmit={event => save(event, true)}>
        <p><label>Phản hồi<br /><textarea required maxLength={3000} value={reply} onChange={event => setReply(event.target.value)} /></label></p>
        <p><label><input type="checkbox" checked={notifyEmail} onChange={event => setNotifyEmail(event.target.checked)} /> Gửi thêm email nếu đã cấu hình</label></p>
        <button disabled={busy || !reply.trim()}>Gửi phản hồi</button>
      </form>}
    {notice && <p role="status">{notice}</p>}
  </article>;
}

export function AdminContacts() {
  const [filter, setFilter] = useState('');
  const { rows, setRows, pager, refresh } = useRows<Contact>('/admin/contacts', 30, filter ? { status: filter } : {});
  return <section><h1>Quản lý liên hệ</h1>
    <label>Lọc trạng thái <select value={filter} onChange={event => { setFilter(event.target.value); refresh(); }}>
      <option value="">Tất cả</option>
      {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {rows.filter(row => !filter || row.status === filter).map(contact => <ContactEditor key={contact.id} contact={contact}
      onChange={value => setRows(previous => previous.map(row => row.id === value.id ? value : row))} />)}
    {pager}
  </section>;
}

const movements = { RECEIPT: 'Nhập kho', SALE: 'Bán', RETURN: 'Hoàn kho', ADJUSTMENT: 'Điều chỉnh' };
type Movement = { id: number; bookTitle: string; orderId: number | null; quantity: number;
  stockAfter: number; type: keyof typeof movements; note: string | null; createdAt: string };
type ReturnItem = { bookId: number; title: string; sold: number; returned: number };

function Returns({ onReceive }: { onReceive: () => void }) {
  const [order, setOrder] = useState('');
  const [loadedOrder, setLoadedOrder] = useState('');
  const [items, setItems] = useState<ReturnItem[]>([]);
  const [selected, setSelected] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const item = items.find(row => String(row.bookId) === selected);

  async function load(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setLoadedOrder('');
    try {
      const { data } = await api.get<ApiEnvelope<ReturnItem[]>>(`/admin/inventory/returns/${order}`);
      setItems(data.data);
      setSelected('');
      setLoadedOrder(order);
    } catch { setMessage('Không tải được đơn hàng đã giao.'); }
    finally { setBusy(false); }
  }

  async function receive(event: FormEvent) {
    event.preventDefault();
    if (!item) return;
    setBusy(true);
    setMessage('');
    try {
      const count = Number(quantity);
      await api.post(`/admin/inventory/returns/${loadedOrder}`, {
        bookId: item.bookId, quantity: count, expectedReturned: item.returned, note,
      });
      setItems(previous => previous.map(row => row.bookId === item.bookId ? { ...row, returned: row.returned + count } : row));
      setSelected('');
      setQuantity('');
      setNote('');
      setMessage('Đã ghi nhận sách trả về kho.');
      onReceive();
    } catch { setMessage('Chưa ghi nhận được. Hãy tải lại đơn hàng trước khi thử lại.'); }
    finally { setBusy(false); }
  }

  return <section><h2>Nhận sách trả về kho</h2>
    <form onSubmit={load}>
      <label>ID đơn đã giao <input type="number" min={1} max={2147483647} step={1} required value={order}
        disabled={busy} onChange={event => { setOrder(event.target.value); setLoadedOrder(''); }} /></label>{' '}
      <button disabled={busy}>Tải sách trong đơn</button>
    </form>
    {loadedOrder && <form onSubmit={receive}>
      <label>Sách trả <select disabled={busy} required value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">Chọn sách</option>
        {items.map(row => <option key={row.bookId} value={row.bookId} disabled={row.sold === row.returned}>
          {row.title} · còn nhận tối đa {row.sold - row.returned}
        </option>)}
      </select></label>
      <p><label>Số lượng trả <input required type="number" min={1} max={item && item.sold - item.returned}
        step={1} value={quantity} onChange={event => setQuantity(event.target.value)} /></label></p>
      <p><label>Lý do nhập lại kho <input required maxLength={255} value={note} onChange={event => setNote(event.target.value)} /></label></p>
      <button disabled={!item || busy}>Nhận hàng trả</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}

export function AdminInventory() {
  const [params] = useSearchParams();
  const preset = params.get('bookId') ?? '';
  const [selected, setSelected] = useState(preset);
  const [search, setSearch] = useState('');
  const [books, setBooks] = useState<Book[]>([]);
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const { rows, pager, refresh } = useRows<Movement>('/admin/inventory/movements', 50, selected ? { bookId: selected } : {});

  useEffect(() => { let active = true;
    const timer = window.setTimeout(() => {
      fetchBooks({ search, limit: 20 }, true).then(result => { if (active) setBooks(result.books); })
        .catch(() => { if (active) setNotice('Không tải được danh sách sách.'); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);

  async function receive(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setNotice('');
    try {
      const { data } = await api.post<ApiEnvelope<{ stock: number }>>(`/admin/inventory/${selected}/receipts`, { quantity: Number(quantity), note });
      setNotice(`Đã nhập kho. Tồn sau giao dịch: ${data.data.stock}.`);
      setQuantity('');
      setNote('');
      refresh();
    } catch { setNotice('Không nhập được kho. Kiểm tra thông báo lỗi.'); }
    finally { setBusy(false); }
  }
  return <section><h1>Nhập kho và lịch sử tồn kho</h1>
    <p><label>Tìm sách <input value={search} onChange={event => setSearch(event.target.value)} /></label></p>
    <form onSubmit={receive}>
      <label>Sách <select value={selected} disabled={busy} onChange={event => { setSelected(event.target.value); refresh(); }}>
        <option value="">Tất cả sách</option>
        {selected && !books.some(book => book.id === selected) && <option value={selected}>Sách #{selected}</option>}
        {books.map(book => <option key={book.id} value={book.id}>{book.title}</option>)}
      </select></label>
      <p><label>Số lượng nhập <input required type="number" min={1} max={2147483647} step={1} value={quantity}
        onChange={event => setQuantity(event.target.value)} /></label></p>
      <p><label>Ghi chú <input maxLength={255} value={note} onChange={event => setNote(event.target.value)} /></label></p>
      <button disabled={!selected || busy}>Nhập kho</button>
    </form>
    {notice && <p role="status">{notice}</p>}
    <Returns onReceive={refresh} />
    <h2>Lịch sử tồn kho</h2>
    <div style={{ overflowX: 'auto' }}><table><thead><tr>
      <th>Thời gian</th><th>Sách</th><th>Loại</th><th>Thay đổi</th><th>Tồn sau giao dịch</th><th>Đơn hàng</th><th>Ghi chú</th>
    </tr></thead><tbody>{rows.map(row => <tr key={row.id}>
      <td>{new Date(row.createdAt).toLocaleString('vi-VN')}</td><td>{row.bookTitle}</td><td>{movements[row.type]}</td>
      <td>{row.quantity > 0 ? '+' : ''}{row.quantity}</td><td>{row.stockAfter}</td><td>{row.orderId ?? '—'}</td><td>{row.note ?? '—'}</td>
    </tr>)}</tbody></table></div>
    {pager}
  </section>;
}
