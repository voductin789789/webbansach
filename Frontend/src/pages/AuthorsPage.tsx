import { FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/httpClient';
import { ApiEnvelope, fetchBooks } from '../api/bookApi';
import BookCard from '../components/common/BookCard';
import type { Book } from '../types';

type Author = { name: string; books: number };

export default function AuthorsPage() {
  const [params, setParams] = useSearchParams();
  const author = params.get('author') ?? '';
  const search = params.get('search') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [input, setInput] = useState(search);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { setInput(search); }, [search]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    async function load() {
      try {
        if (author) {
          const result = await fetchBooks({ author, page, limit: 12 });
          if (!active) return;
          setBooks(result.books);
          setHasMore(page < (result.pagination?.totalPages ?? 0));
        } else {
          const { data } = await api.get<ApiEnvelope<{ authors: Author[]; hasMore: boolean }>>('/authors', { params: { page, search } });
          if (!active) return;
          setAuthors(data.data.authors);
          setHasMore(data.data.hasMore);
        }
      } catch {
        if (active) setError('Không thể tải dữ liệu tác giả. Vui lòng thử lại.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [author, page, search]);

  function searchAuthors(event: FormEvent) {
    event.preventDefault();
    const value = input.trim();
    setParams(value ? { search: value } : {});
  }

  function move(next: number) {
    const value = new URLSearchParams(params);
    value.set('page', String(next));
    setParams(value);
  }

  return <main className="container catalog-page">
    <div className="page-heading"><div><h1>{author || 'Tác giả'}</h1>
      {author && <Link to="/authors">← Tất cả tác giả</Link>}
    </div></div>
    {!author && <form className="catalog-tools" onSubmit={searchAuthors}>
      <label className="catalog-search">Tìm tác giả
        <input maxLength={191} value={input} onChange={event => setInput(event.target.value)} />
      </label>
      <button type="submit">Tìm kiếm</button>
    </form>}
    {loading ? <p role="status">Đang tải…</p> : error ? <p role="alert">{error}</p> : author
      ? books.length ? <div className="book-grid">{books.map(book => <BookCard key={book.id} book={book} />)}</div>
        : <p className="empty-state">Tác giả này hiện chưa có sách mở bán.</p>
      : authors.length ? <ul>{authors.map(item =>
        <li key={item.name}><Link to={`/authors?author=${encodeURIComponent(item.name)}`}>{item.name}</Link> · {item.books} đầu sách</li>)}</ul>
        : <p className="empty-state">Không tìm thấy tác giả.</p>}
    {!loading && !error && (page > 1 || hasMore) && <nav className="pagination" aria-label="Phân trang tác giả">
      <button disabled={page <= 1} onClick={() => move(page - 1)}>Trang trước</button>
      <span>Trang {page}</span>
      <button disabled={!hasMore} onClick={() => move(page + 1)}>Trang sau</button>
    </nav>}
  </main>;
}
