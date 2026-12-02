// src/pages/CheckoutPage.tsx
import React, { useEffect, useState, useRef } from 'react';
import type { CartItem } from '../types';
import { api } from '../api/httpClient';
import { isCurrentSession } from '../api/session';
import { isAxiosError } from 'axios';
import { fetchBook, type ApiEnvelope } from '../api/bookApi';
import type { Address } from '../components/common/AccountServices';
import { useAuth } from '../providers/AuthProvider';
import { useCart } from '../providers/CartProvider';
import { formatMillisVND, formatOrderVND, formatLedgerVND, lineMillisVND } from '../types/formatVND';
import { toast } from '../components/ui/Toast';
import { Button, Input } from '../components/ui';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';

interface PendingCheckout {
  directPurchase: boolean;
  payload: {
    recipientName: string;
    recipientPhone: string;
    shippingAddress: string;
    paymentMethod: 'COD';
    clientRequestId: string;
    checkoutSource?: 'CART' | 'BUY_NOW';
    voucherCode?: string;
    expectedTotal?: string;
    items: { bookId: number; quantity: number; expectedUnitPrice: number }[];
  };
}
type Quote = { subtotal: string; shippingFee: string; discount: string; total: string };

export const CheckoutPage: React.FC = () => {
  const { items: cartItems, refreshStock, stockLoading, updateQuantity } = useCart();
  const [searchParams] = useSearchParams();
  const directPurchase = searchParams.get('mode') === 'buy-now';
  const [directItem, setDirectItem] = useState<CartItem | null>(() => {
    try {
      const data = sessionStorage.getItem('bookstore_buy_now');
      const item = data ? JSON.parse(data) as CartItem : null;
      return item && item.bookId && Number.isInteger(item.quantity) && item.quantity > 0 ? item : null;
    } catch { return null; }
  });
  const items = directPurchase ? (directItem ? [directItem] : []) : cartItems;
  const changeCheckoutQuantity = (item: CartItem, requested: number) => {
    if (!Number.isSafeInteger(requested) || requested < 1) return;
    const max = item.stock;
    if (max === undefined || max <= 0 || requested > max) {
      toast.error(`Số lượng vượt tồn kho hiện có (${max ?? 'chưa xác minh'}).`);
      return;
    }
    if (directPurchase) {
      const updated = { ...item, quantity: requested };
      setDirectItem(updated);
      sessionStorage.setItem('bookstore_buy_now', JSON.stringify(updated));
    } else updateQuantity(item.bookId, requested);
  };
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, user, session } = useAuth();
  const pendingKey = `bookstore_checkout_pending:${user?.id}`;
  const [submitting, setSubmitting] = useState(false);
  const requestInFlight = useRef(false);
  const [pending, setPending] = useState<PendingCheckout | null>(() => {
    try { return JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null'); }
    catch { return null; }
  });
  const [priceReview, setPriceReview] = useState<Record<string, { previous: number; current: number }>>({});
  const displayPrice = (item: CartItem) => priceReview[item.bookId]?.current ?? item.price;
  const [voucherInput, setVoucherInput] = useState('');
  const [voucher, setVoucher] = useState('');
  const [quoteVersion, setQuoteVersion] = useState(0);
  const [offeredQuote, setOfferedQuote] = useState<{ key: string; value: Quote }>();
  const [quoteError, setQuoteError] = useState('');
  const quoteItems = JSON.stringify(items.map(item => ({ bookId: Number(item.bookId), quantity: item.quantity })));
  const quoteKey = JSON.stringify([quoteItems, voucher, quoteVersion, user?.id]);
  const quote = offeredQuote?.key === quoteKey ? offeredQuote.value : undefined;
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState('');
  // Khởi tạo ngay từ thông tin tài khoản của tab hiện tại.
  // Luôn tải /auth/me để lấy bản mới nhất từ MySQL (qua Backend).
  const [name, setName] = useState(() => user?.name ?? '');
  const [phone, setPhone] = useState(() => user?.phone ?? '');
  const [address, setAddress] = useState(() => user?.address ?? '');
  const [loadingProfile, setLoadingProfile] = useState(isAuthenticated);
  const [profileNotice, setProfileNotice] = useState('');
  const editedFields = useRef({ name: false, phone: false, address: false });

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setLoadingProfile(false);
      return;
    }
    let active = true;
    // Dùng JWT của tab hiện tại; không đọc tài khoản tab khác.
    Promise.allSettled([
      api.get('/auth/me', { bookstoreSession: session }),
      isAdmin ? Promise.resolve(null) : api.get<ApiEnvelope<Address[]>>('/addresses', { bookstoreSession: session }),
    ]).then(([profileResult, addressResult]) => {
      if (!active) return;
      const profile = profileResult.status === 'fulfilled' ? profileResult.value.data?.data : undefined;
      const addresses = addressResult.status === 'fulfilled' ? addressResult.value?.data.data ?? [] : [];
      setSavedAddresses(addresses);
      const preferred = addresses.find(value => value.isDefault);
      if (!editedFields.current.name) setName(preferred?.recipientName ?? profile?.name ?? user.name ?? '');
      if (!editedFields.current.phone) setPhone(preferred?.recipientPhone ?? profile?.phone ?? user.phone ?? '');
      if (!editedFields.current.address) setAddress(preferred?.shippingAddress ?? profile?.address ?? user.address ?? '');
      if (!Object.values(editedFields.current).some(Boolean)) setSelectedAddress(preferred ? String(preferred.id) : '');
      if (!profile && !preferred) setProfileNotice('Bạn vẫn có thể nhập thông tin nhận hàng.');
    }).finally(() => { if (active) setLoadingProfile(false); });
    return () => { active = false; };
  }, [isAuthenticated, isAdmin, user, session]);

  useEffect(() => {
    if (!isAuthenticated || pending || quoteItems === '[]') return;
    const controller = new AbortController();
    setQuoteError('');
    api.post<ApiEnvelope<Quote>>('/orders/quote', { items: JSON.parse(quoteItems), voucherCode: voucher || undefined },
      { signal: controller.signal, bookstoreSession: session })
      .then(({ data }) => { if (!controller.signal.aborted) setOfferedQuote({ key: quoteKey, value: data.data }); })
      .catch(error => {
        if (!controller.signal.aborted) setQuoteError(isAxiosError<{ message?: string }>(error)
          ? error.response?.data?.message ?? 'Chưa tải được tổng thanh toán.' : 'Chưa tải được tổng thanh toán.');
      });
    return () => controller.abort();
  }, [isAuthenticated, pending, quoteItems, quoteKey, voucher, session]);

  const handleNameChange = (value: string) => { editedFields.current.name = true; setName(value); };
  const handlePhoneChange = (value: string) => { editedFields.current.phone = true; setPhone(value); };
  const handleAddressChange = (value: string) => { editedFields.current.address = true; setAddress(value); };

  async function checkPrices(lines = items.map(item => ({ bookId: item.bookId, price: displayPrice(item) }))) {
    const latest = await Promise.all(lines.map(item => fetchBook(item.bookId)));
    if (!isCurrentSession(session)) return null;
    const changes = Object.fromEntries(lines.flatMap((item, index) =>
      item.price === latest[index].price ? [] : [[item.bookId, {
        previous: item.price, current: latest[index].price,
      }]],
    ));
    if (Object.keys(changes).length) {
      setQuoteVersion(value => value + 1);
      setPriceReview(current => ({ ...current, ...changes }));
      return null;
    }
    return latest;
  }

  async function sendPending(request: PendingCheckout) {
    try {
      const { data } = await api.post<{ data: { id: number; orderCode: string } }>('/orders', request.payload, {
        bookstoreSession: session,
      });
      if (!isCurrentSession(session)) return;
      sessionStorage.removeItem(pendingKey);
      setPending(null);
      if (request.directPurchase) sessionStorage.removeItem('bookstore_buy_now');
      void refreshStock();
      toast.success('Đơn hàng đã được lưu: ' + data.data.orderCode);
      navigate(`/my-orders/${data.data.id}`);
    } catch (error) {
      if (!isCurrentSession(session)) return;
      const response = isAxiosError<{ code?: string }>(error) ? error.response : undefined;
      if (response && [400, 403, 404, 409, 422].includes(response.status)) {
        sessionStorage.removeItem(pendingKey);
        setPending(null);
        if (response.data?.code === 'PRICE_CHANGED') {
          setQuoteVersion(value => value + 1);
          try {
            await checkPrices(request.payload.items.map(item => ({
              bookId: String(item.bookId), price: item.expectedUnitPrice,
            })));
          }
          catch { toast.error('Hãy tải lại giá trước khi xác nhận.'); }
        } else if (['QUOTE_CHANGED', 'VOUCHER_UNAVAILABLE'].includes(response.data?.code ?? '')) {
          setQuoteVersion(value => value + 1);
          toast.error('Giá hoặc voucher đã thay đổi. Hãy kiểm tra tổng tiền mới.');
        } else {
          toast.error('Không thể đặt hàng. Vui lòng kiểm tra giỏ hàng.');
        }
      } else {
        toast.error('Chưa xác định được kết quả. Hãy thử lại yêu cầu đã lưu.');
      }
    }
  }

  const handleOrder = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (requestInFlight.current || !isCurrentSession(session)) return;
    if (!isAuthenticated) { navigate('/login'); return; }
    requestInFlight.current = true;
    setSubmitting(true);
    try {
      if (pending) { await sendPending(pending); return; }
      if (loadingProfile || !quote || !items.length || name.trim().length < 2 || !/^0\d{9}$/.test(phone) || address.trim().length < 5) {
        toast.error('Kiểm tra giỏ hàng, tên, số điện thoại và địa chỉ giao hàng'); return;
      }
      const latest = await checkPrices();
      if (!latest) return;
      const invalid = latest.find((book, index) => (book.stock ?? 0) < items[index].quantity);
      if (invalid) {
        toast.error(`Sách "${invalid.title}" chỉ còn ${invalid.stock ?? 0} cuốn. Vui lòng điều chỉnh giỏ hàng.`);
        if (!directPurchase) await refreshStock();
        return;
      }
      const request: PendingCheckout = { directPurchase, payload: {
        recipientName: name.trim(), recipientPhone: phone, shippingAddress: address.trim(),
        paymentMethod: 'COD', clientRequestId: crypto.randomUUID(),
        checkoutSource: directPurchase ? 'BUY_NOW' : 'CART',
        voucherCode: voucher || undefined, expectedTotal: quote.total,
        items: items.map((item, index) => ({
          bookId: Number(item.bookId), quantity: item.quantity, expectedUnitPrice: latest[index].price,
        })),
      }};
      sessionStorage.setItem(pendingKey, JSON.stringify(request));
      setPending(request);
      await sendPending(request);
    } catch { toast.error('Không thể kiểm tra sách hoặc lưu yêu cầu đặt hàng.'); }
    finally {
      requestInFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ padding: '36px 16px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#2C3E50', marginBottom: '24px' }}>
        Thanh Toán & Đặt Hàng
      </h1>

      {pending ? <div role="status">
        <p>Yêu cầu đặt hàng đã được lưu. Thử lại để lấy kết quả.</p>
        <Button type="button" disabled={submitting} onClick={() => void handleOrder()}>Thử lại yêu cầu đặt hàng</Button>
      </div> : items.length === 0 ? <p>Không có sách để đặt hàng. <Link to="/books">Chọn sách</Link></p> : <form onSubmit={handleOrder} style={{ maxWidth: '600px', backgroundColor: '#FFFFFF', padding: '28px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
        <div style={{ background: '#edf7ff', border: '1px solid #d4e9f8', padding: '12px 14px', borderRadius: 10, color: '#28506b', fontSize: 13, marginBottom: 20 }}>
          {loadingProfile ? 'Đang tải thông tin nhận hàng từ tài khoản...' : (profileNotice || 'Họ tên và số điện thoại được điền tự động từ tài khoản; bạn có thể sửa nếu cần.')}
        </div>
        {savedAddresses.length > 0 && <p><label>Địa chỉ đã lưu <select value={selectedAddress} onChange={event => {
          const saved = savedAddresses.find(value => String(value.id) === event.target.value);
          setSelectedAddress(event.target.value);
          if (saved) { handleNameChange(saved.recipientName); handlePhoneChange(saved.recipientPhone); handleAddressChange(saved.shippingAddress); }
        }}><option value="">Nhập địa chỉ khác</option>{savedAddresses.map(saved => <option key={saved.id} value={saved.id}>
          {saved.recipientName} · {saved.shippingAddress}{saved.isDefault ? ' (Mặc định)' : ''}
        </option>)}</select></label></p>}
        <Input label="Họ và tên người nhận *" value={name} onChange={(e) => { setSelectedAddress(''); handleNameChange(e.target.value); }} autoComplete="name" required />
        <Input label="Số điện thoại liên hệ *" type="tel" inputMode="tel" value={phone} onChange={(e) => { setSelectedAddress(''); handlePhoneChange(e.target.value); }} autoComplete="tel" required />
        <Input label="Địa chỉ nhận hàng *" value={address} onChange={(e) => { setSelectedAddress(''); handleAddressChange(e.target.value); }} autoComplete="street-address" required />
        <p style={{ fontSize: 12, color: '#64748b', marginTop: -6, marginBottom: 20 }}>
          Thay đổi tại đây chỉ áp dụng cho đơn hàng này, không làm thay đổi hồ sơ tài khoản.
        </p>

        <div style={{marginBottom:16}}><h2 style={{fontSize:17}}>Sách đặt mua {directPurchase ? '(Mua ngay)' : '(Giỏ hàng)'}</h2>{items.map(i => <div key={i.bookId} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',padding:'10px 0',borderBottom:'1px solid #e2e8f0'}}>
          <span>{i.title} — {formatMillisVND(lineMillisVND(displayPrice(i), i.quantity))}
            {priceReview[i.bookId] && <small role="status" style={{ display: 'block' }}>
              Đơn giá đã đổi: {formatOrderVND(priceReview[i.bookId].previous)} → {formatOrderVND(displayPrice(i))}. Vui lòng xác nhận lại.
            </small>}
          </span>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <button type="button" aria-label={`Giảm số lượng ${i.title}`} disabled={submitting||i.quantity<=1} onClick={()=>changeCheckoutQuantity(i,i.quantity-1)}>−</button>
            <strong aria-label="Số lượng đã chọn">{i.quantity}</strong>
            <button type="button" aria-label={`Tăng số lượng ${i.title}`} disabled={submitting||i.stock===undefined||i.quantity>=i.stock} onClick={()=>changeCheckoutQuantity(i,i.quantity+1)}>+</button>
          </div>
        </div>)}</div>
        <div style={{ margin: '20px 0', padding: '16px', backgroundColor: '#F8FAFC', borderRadius: '6px' }}>
          <p><label>Mã voucher <input maxLength={32} value={voucherInput} onChange={event => setVoucherInput(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} /></label>{' '}
            <button type="button" disabled={!voucherInput.trim() || submitting} onClick={() => {
              setVoucher(voucherInput.trim().toUpperCase()); setQuoteVersion(value => value + 1);
            }}>Áp dụng voucher</button>{' '}
            {voucher && <button type="button" disabled={submitting} onClick={() => { setVoucher(''); setVoucherInput(''); }}>Bỏ voucher</button>}</p>
          {voucher && <p>Mã đã chọn: {voucher}</p>}
          {quoteError && <p role="alert">{quoteError} <button type="button" onClick={() => setQuoteVersion(value => value + 1)}>Tải lại</button></p>}
          {quote && <><p>Tiền sách {formatLedgerVND(quote.subtotal)}</p><p>Phí giao hàng {formatLedgerVND(quote.shippingFee)}</p>
            <p>Giảm giá {formatLedgerVND(quote.discount)}</p></>}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '16px' }}>
            <span>Tổng thanh toán:</span>
            <span style={{ color: '#E74C3C' }}>{quote ? formatLedgerVND(quote.total) : quoteError ? 'Chưa có' : 'Đang tính…'}</span>
          </div>
        </div>

        <Button type="submit" variant="primary" fullWidth size="lg" disabled={submitting || loadingProfile || stockLoading || !quote}>
          {submitting ? 'ĐANG ĐẶT HÀNG...' : 'XÁC NHẬN ĐẶT HÀNG'}
        </Button>
      </form>}
    </div>
  );
};

export default CheckoutPage;

