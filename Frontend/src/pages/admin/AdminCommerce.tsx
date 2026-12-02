import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../api/httpClient';
import type { ApiEnvelope } from '../../api/bookApi';
import { formatLedgerVND } from '../../types/formatVND';

type Mail = { id: number; to: string; subject: string; text: string; expiresAt: number };
export function DevMailbox() {
  const [messages, setMessages] = useState<Mail[]>([]);
  const [error, setError] = useState(false);
  async function load(signal?: AbortSignal) {
    try {
      const { data } = await api.get<ApiEnvelope<Mail[]>>('/admin/dev-mail', { signal });
      if (!signal?.aborted) { setMessages(data.data); setError(false); }
    } catch { if (!signal?.aborted) setError(true); }
  }
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);
  async function remove(id: number) {
    try { await api.delete(`/admin/dev-mail/${id}`); setMessages(rows => rows.filter(row => row.id !== id)); }
    catch { setError(true); }
  }
  function link(message: Mail) {
    const url = message.text.split('\n').map(line => URL.parse(line)).find(value => value?.pathname === '/reset-password');
    if (!url || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || !url.hash) return null;
    return <a href={url.href} target="_blank" rel="noreferrer">Mở liên kết đặt lại mật khẩu</a>;
  }
  return <section><h1>Hộp thư mô phỏng development</h1>
    <p>Thư chỉ có trên máy local và tự hết hạn sau 15 phút.</p>
    <button onClick={() => load()}>Tải thư mới</button>
    {error ? <p role="alert">Hộp thư development chưa bật hoặc không truy cập được.</p>
      : !messages.length && <p>Chưa có thư.</p>}
    {messages.map(message => <article key={message.id} style={{ marginBlock: 16, overflowWrap: 'anywhere' }}>
      <h2>{message.subject}</h2><p>{message.to}</p>
      <p>{link(message)}</p>
      <button onClick={() => remove(message.id)}>Xóa thư</button>
    </article>)}
  </section>;
}

type Voucher = { id: number; code: string; kind: 'FIXED' | 'PERCENT'; value: number; minimumSubtotal: number;
  startsAt: string; expiresAt: string; usageLimit: number; isActive: boolean };

export function AdminVouchers() {
  const [rows, setRows] = useState<Voucher[]>([]);
  const [before, setBefore] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    api.get<ApiEnvelope<Voucher[]>>('/admin/vouchers', { params: { before }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRows(data.data); })
      .catch(() => { if (!controller.signal.aborted) setNotice('Không tải được voucher.'); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [before]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setNotice('');
    try {
      const { data: result } = await api.post<ApiEnvelope<Voucher>>('/admin/vouchers', {
        code: data.get('code'), kind: data.get('kind'), value: Number(data.get('value')),
        minimumSubtotal: Number(data.get('minimumSubtotal')), usageLimit: Number(data.get('usageLimit')),
        startsAt: new Date(String(data.get('startsAt'))).toISOString(), expiresAt: new Date(String(data.get('expiresAt'))).toISOString(),
      });
      if (before) setBefore(undefined);
      else setRows(old => [result.data, ...old].slice(0, 50));
      form.reset();
      setNotice('Đã tạo voucher.');
    } catch { setNotice('Không tạo được voucher. Kiểm tra điều kiện và thời hạn.'); }
    finally { setBusy(false); }
  }
  async function toggle(row: Voucher) {
    setBusy(true);
    try {
      const { data } = await api.patch<ApiEnvelope<Voucher>>(`/admin/vouchers/${row.id}`, { isActive: !row.isActive });
      setRows(old => old.map(item => item.id === row.id ? data.data : item));
      setNotice('Đã đổi trạng thái voucher.');
    } catch { setNotice('Không đổi được trạng thái voucher.'); }
    finally { setBusy(false); }
  }
  return <section><h1>Voucher giảm giá</h1>
    <form onSubmit={submit} style={{ display: 'grid', gap: 8, maxWidth: 500 }}>
      <label>Mã voucher <input name="code" required minLength={3} maxLength={32} /></label>
      <label>Loại giảm <select name="kind"><option value="FIXED">Số tiền</option><option value="PERCENT">Phần trăm</option></select></label>
      <label>Mức giảm <input name="value" type="number" min={1} step={1} required /></label>
      <label>Tiền sách tối thiểu <input name="minimumSubtotal" type="number" min={0} defaultValue={0} step={1} required /></label>
      <label>Giới hạn lượt <input name="usageLimit" type="number" min={1} step={1} required /></label>
      <label>Bắt đầu <input name="startsAt" type="datetime-local" required /></label>
      <label>Hết hạn <input name="expiresAt" type="datetime-local" required /></label>
      <div><button disabled={busy}>Tạo voucher</button></div>
    </form>
    {notice && <p role="status">{notice}</p>}
    {rows.map(row => <article key={row.id} style={{ marginBlock: 12 }}>
      <strong>{row.code}</strong> · {row.kind === 'PERCENT' ? `${row.value}%` : formatLedgerVND(String(row.value))}
      {' · '}{row.usageLimit} lượt · đơn tối thiểu {formatLedgerVND(String(row.minimumSubtotal))}
      <p>{new Date(row.startsAt).toLocaleString('vi-VN')} – {new Date(row.expiresAt).toLocaleString('vi-VN')}</p>
      <button disabled={busy} onClick={() => toggle(row)}>{row.isActive ? 'Tắt voucher' : 'Bật voucher'}</button>
    </article>)}
    <button disabled={busy || !before} onClick={() => setBefore(undefined)}>Trang đầu</button>{' '}
    <button disabled={busy || rows.length < 50} onClick={() => setBefore(rows.at(-1)?.id)}>Trang sau</button>
  </section>;
}

type Totals = { orders: number; delivered: string; paid: string; cod: string };
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export function AdminReports() {
  const [from, setFrom] = useState(() => today().slice(0, 8) + '01');
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<Totals>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function load(exportFile = false) {
    setBusy(true);
    setNotice('');
    try {
      const params = { from, to };
      if (exportFile) {
        const { data } = await api.get<Blob>('/admin/reports/revenue.xlsx', { params, responseType: 'blob' });
        const url = URL.createObjectURL(data);
        const link = document.createElement('a');
        link.href = url;
        link.download = `doanh-thu-${from}-${to}.xlsx`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const { data } = await api.get<ApiEnvelope<Totals>>('/admin/reports/revenue', { params });
        setReport(data.data);
      }
    } catch { setNotice('Không lấy được báo cáo. Kiểm tra khoảng ngày.'); }
    finally { setBusy(false); }
  }
  return <section><h1>Báo cáo doanh thu</h1>
    <p>Lọc theo ngày tạo đơn, múi giờ Việt Nam.</p>
    <form onSubmit={event => { event.preventDefault(); void load(); }}>
      <label>Từ ngày <input required type="date" value={from} onChange={event => { setFrom(event.target.value); setReport(undefined); }} /></label>{' '}
      <label>Đến ngày <input required type="date" min={from} value={to} onChange={event => { setTo(event.target.value); setReport(undefined); }} /></label>{' '}
      <button disabled={busy}>Xem báo cáo</button>{' '}
      <button type="button" disabled={busy || !from || !to || from > to} onClick={() => load(true)}>Tải Excel</button>
    </form>
    {notice && <p role="alert">{notice}</p>}
    {report && <dl>
      <dt>Số đơn</dt><dd>{report.orders}</dd>
      <dt>Giá trị đã giao</dt><dd>{formatLedgerVND(report.delivered)}</dd>
      <dt>Giá trị đã thanh toán</dt><dd>{formatLedgerVND(report.paid)}</dd>
      <dt>COD đã xác nhận</dt><dd>{formatLedgerVND(report.cod)}</dd>
    </dl>}
  </section>;
}
