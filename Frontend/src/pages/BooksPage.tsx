import { useEffect, useState } from 'react';
import {
  useNavigate,
  useParams,
  useSearchParams
} from 'react-router-dom';

import { api } from '../api/httpClient';
import { fetchBooks } from '../api/bookApi';
import type { Book } from '../types';
import BookCard from '../components/common/BookCard';
import { Search, SlidersHorizontal } from 'lucide-react';

interface Category {
  id: number;
  name: string;
  slug: string;
}

export default function BooksPage() {
  const [params, setParams] = useSearchParams();
  const { slug } = useParams();
  const navigate = useNavigate();

  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);

  const [pages, setPages] = useState(1);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const page = Math.max(1, Number(params.get('page')) || 1);
  const search = params.get('search') || '';
  const categoryId = params.get('categoryId') || '';
  const sort = params.get('sort') || 'newest';

  const minPrice = params.get('minPrice') || undefined;
  const maxPrice = params.get('maxPrice') || undefined;

  // Nội dung đang nhập, độc lập với URL.
  const [searchInput, setSearchInput] = useState(search);

  // Trạng thái bộ gõ tiếng Việt.
  const [composing, setComposing] = useState(false);

  // Đồng bộ khi chuyển trang hoặc thay đổi URL.
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Chỉ tìm kiếm sau khi người dùng ngừng gõ 350ms.
  useEffect(() => {
    const keyword = searchInput.trim().normalize('NFC');

    if (composing || keyword === search) return;

    const timer = window.setTimeout(() => {
      setParams(previous => {
        const next = new URLSearchParams(previous);

        if (keyword) {
          next.set('search', keyword);
        } else {
          next.delete('search');
        }

        next.delete('page');

        return next;
      }, { replace: true });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchInput, search, composing, setParams]);

  // Tải danh mục.
  useEffect(() => {
    let active = true;

    api.get('/categories')
      .then(response => {
        if (active) {
          setCategories(response.data.data || []);
        }
      })
      .catch(() => {
        if (active) setCategories([]);
      })
      .finally(() => {
        if (active) setCategoriesLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Tải danh sách sách.
  useEffect(() => {
    let active = true;

    if (slug && !categoriesLoaded) return;

    setLoading(true);
    setError('');

    async function loadBooks() {
      try {
        let id = categoryId;

        if (slug) {
          const category = categories.find(
            item => item.slug === slug
          );

          if (!category) {
            setBooks([]);
            setCount(0);
            setPages(1);
            return;
          }

          id = String(category.id);
        }

        const sorting: Record<
          string,
          { sortBy: string; sortOrder: string }
        > = {
          newest: {
            sortBy: 'createdAt',
            sortOrder: 'desc'
          },
          priceAsc: {
            sortBy: 'price',
            sortOrder: 'asc'
          },
          priceDesc: {
            sortBy: 'price',
            sortOrder: 'desc'
          },
          title: {
            sortBy: 'title',
            sortOrder: 'asc'
          }
        };

        const result = await fetchBooks({
          page,
          limit: 12,
          search: search || undefined,
          categoryId: id || undefined,
          minPrice,
          maxPrice,
          ...(sorting[sort] || sorting.newest)
        });

        if (active) {
          setBooks(result.books);
          setPages(result.pagination?.totalPages || 1);
          setCount(result.pagination?.total || 0);
        }

      } catch {
        if (active) {
          setError(
            'Không thể tải danh sách sách. Hãy kiểm tra Backend.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadBooks();

    return () => {
      active = false;
    };

  }, [
    page,
    search,
    categoryId,
    slug,
    sort,
    minPrice,
    maxPrice,
    categories,
    categoriesLoaded
  ]);

  // Cập nhật bộ lọc và phân trang.
  const change = (key: string, value: string) => {
    setParams(previous => {
      const next = new URLSearchParams(previous);

      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }

      if (key !== 'page') {
        next.delete('page');
      }

      return next;
    });
  };

  return (
    <main className="container catalog-page">

      <div className="page-heading">
        <div>
          <span className="eyebrow">
            TỦ SÁCH CỦA CHÚNG TÔI
          </span>

          <h1>Khám phá sách</h1>

          <p>
            Tìm cuốn sách bạn yêu thích từ kho sách hiện có.
          </p>
        </div>
      </div>

      <section
        className="catalog-tools"
        aria-label="Bộ lọc sách"
      >
        <div className="catalog-search">
          <Search size={19} />

          <input
            aria-label="Tìm sách"
            placeholder="Tìm theo tên sách hoặc tác giả..."
            value={searchInput}
            maxLength={191}
            autoComplete="off"
            spellCheck={false}
            onChange={event => {
              setSearchInput(event.target.value);
            }}
            onCompositionStart={() => {
              setComposing(true);
            }}
            onCompositionEnd={event => {
              setSearchInput(event.currentTarget.value);
              setComposing(false);
            }}
          />
        </div>

        <label className="catalog-select">
          <SlidersHorizontal size={17} />

          <select
            aria-label="Danh mục sách"
            value={
              slug
                ? categories.find(c => c.slug === slug)?.id || ''
                : categoryId
            }
            onChange={event => {
              const value = event.target.value;

              if (slug) {
                const next = new URLSearchParams(params);

                if (value) {
                  next.set('categoryId', value);
                } else {
                  next.delete('categoryId');
                }

                next.delete('page');

                navigate(`/books?${next.toString()}`);
              } else {
                change('categoryId', value);
              }
            }}
          >
            <option value="">Tất cả danh mục</option>

            {categories.map(category => (
              <option
                key={category.id}
                value={category.id}
              >
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <select
          className="sort-select"
          aria-label="Sắp xếp sách"
          value={sort}
          onChange={event => change('sort', event.target.value)}
        >
          <option value="newest">Mới cập nhật</option>
          <option value="priceAsc">Giá thấp đến cao</option>
          <option value="priceDesc">Giá cao đến thấp</option>
          <option value="title">Tên A – Z</option>
        </select>
      </section>

      <div className="catalog-summary">
        {loading
          ? 'Đang tải sách...'
          : error
            ? 'Không tải được sách'
            : `${count.toLocaleString('vi-VN')} đầu sách phù hợp`}
      </div>

      {error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : loading ? (
        <p>Đang tải dữ liệu...</p>
      ) : books.length > 0 ? (
        <div className="book-grid">
          {books.map(book => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          Không có cuốn sách nào phù hợp.
          Hãy thử từ khóa hoặc danh mục khác.
        </div>
      )}

      {!loading && !error && pages > 1 && (
        <nav
          aria-label="Phân trang"
          className="pagination"
        >
          <button
            disabled={page <= 1}
            onClick={() => change('page', String(page - 1))}
          >
            ← Trước
          </button>

          <span>Trang {page} / {pages}</span>

          <button
            disabled={page >= pages}
            onClick={() => change('page', String(page + 1))}
          >
            Sau →
          </button>
        </nav>
      )}

    </main>
  );
}