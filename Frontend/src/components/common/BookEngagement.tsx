import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/httpClient';
import { fetchBook, type ApiEnvelope, type BookReview } from '../../api/bookApi';
import { useAuth } from '../../providers/AuthProvider';

type ReviewAccess = { eligible: boolean; review: { rating: number; comment: string | null; isHidden: boolean } | null };

export default function BookEngagement({ id, initialReviews }: { id: string; initialReviews: BookReview[] }) {
  const { user, isAdmin } = useAuth();
  const customer = Boolean(user && !isAdmin);
  const [reviews, setReviews] = useState(initialReviews);
  const [access, setAccess] = useState<ReviewAccess>();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!customer) return;
    const controller = new AbortController();
    api.get<ApiEnvelope<ReviewAccess>>(`/books/${id}/review`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setAccess(data.data);
        setRating(data.data.review?.rating ?? 5);
        setComment(data.data.review?.comment ?? '');
      }).catch(() => { if (!controller.signal.aborted) setNotice('Không tải được quyền đánh giá.'); });
    return () => controller.abort();
  }, [id, customer]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const { data } = await api.put<ApiEnvelope<BookReview & { isHidden: boolean }>>(`/books/${id}/review`, { rating, comment });
      setAccess({ eligible: true, review: data.data });
      setReviews((await fetchBook(id)).reviews);
      setNotice(data.data.isHidden ? 'Đã lưu. Đánh giá đang được ẩn.' : 'Đã lưu đánh giá.');
    } catch { setNotice('Không thể hoàn tất thao tác đánh giá.'); }
    finally { setBusy(false); }
  }

  async function addFavorite() {
    setBusy(true);
    setNotice('');
    try {
      await api.put(`/wishlist/${id}`);
      setNotice('Đã lưu vào danh sách yêu thích.');
    } catch { setNotice('Không lưu được sách yêu thích.'); }
    finally { setBusy(false); }
  }

  return <section className="related-books">
    {customer && <p><button type="button" disabled={busy} onClick={addFavorite}>Thêm vào yêu thích</button> <Link to="/wishlist">Xem danh sách yêu thích</Link></p>}
    <h2>Đánh giá sách ({reviews.length})</h2>
    {reviews.map(review => <article key={review.id}>
      <strong>{review.user.name} · {review.rating}/5 {review.verifiedPurchase && '· Đã mua sách'}</strong>
      {review.comment && <p style={{ overflowWrap: 'anywhere' }}>{review.comment}</p>}
    </article>)}
    {!reviews.length && <p>Chưa có đánh giá.</p>}
    {!user && <p><Link to="/login">Đăng nhập</Link> để đánh giá sách đã mua.</p>}
    {customer && access?.eligible === false && <p>Bạn có thể đánh giá sau khi đơn mua sách này được giao.</p>}
    {customer && access?.eligible && <form onSubmit={save}>
      <label>Điểm <select value={rating} onChange={event => setRating(Number(event.target.value))}>
        {[5, 4, 3, 2, 1].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <p><label>Bình luận<br /><textarea value={comment} maxLength={2000} onChange={event => setComment(event.target.value)} /></label></p>
      <button disabled={busy}>Lưu đánh giá</button>
    </form>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
