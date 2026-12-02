import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/httpClient';
import { mapBook, type ApiEnvelope, type BackendBook } from '../api/bookApi';
import BookCard from '../components/common/BookCard';

type Entry = { bookId: number; book: BackendBook };

export default function WishlistPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [next, setNext] = useState<number>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  async function load(before?: number, signal?: AbortSignal) {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.get<ApiEnvelope<Entry[]>>('/wishlist', { params: { before }, signal });
      if (signal?.aborted) return;
      setEntries(existing => before ? [...existing, ...data.data] : data.data);
      setNext(data.data.length === 50 ? data.data.at(-1)?.bookId : undefined);
    } catch { if (!signal?.aborted) setError('Không tải được danh sách.'); }
    finally { if (!signal?.aborted) setBusy(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(undefined, controller.signal);
    return () => controller.abort();
  }, []);

  async function remove(bookId: number) {
    setBusy(true);
    setError('');
    try {
      await api.delete(`/wishlist/${bookId}`);
      setEntries(existing => existing.filter(entry => entry.bookId !== bookId));
    } catch { setError('Không xóa được sách khỏi danh sách.'); }
    finally { setBusy(false); }
  }

  return <main className="container">
    <h1>Sách yêu thích</h1>
    {error && <p role="alert">{error} <button onClick={() => load()} disabled={busy}>Tải lại</button></p>}
    {busy && <p role="status">Đang xử lý…</p>}
    {!busy && !error && !entries.length && <p>Danh sách trống. <Link to="/books">Xem sách</Link></p>}
    <div className="book-grid">{entries.map(({ bookId, book }) => <div key={bookId}>
      <BookCard book={mapBook(book)} />
      <button type="button" disabled={busy} onClick={() => remove(bookId)}>Bỏ yêu thích</button>
    </div>)}</div>
    {next && <button type="button" disabled={busy} onClick={() => load(next)}>Xem thêm</button>}
  </main>;
}
