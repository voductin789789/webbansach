import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import type { Book } from '../../types';
import BookCover from './BookCover';
import './BookGallery.css';

export default function BookGallery({ book }: { book: Book }) {
  const [selected, setSelected] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const cover = book.images?.find(image => image.url === book.coverImage);
  const images = [
    ...(book.coverImage ? [{ url: book.coverImage, thumbnailUrl: cover?.thumbnailUrl, alt: cover?.alt }] : []),
    ...(book.images ?? []).filter(image => image.url !== book.coverImage),
  ];
  const current = images[selected] ?? images[0];
  const move = (step: number) => setSelected(index => (index + step + images.length) % images.length);
  const markFailed = (url: string) => setFailed(previous => previous.includes(url) ? previous : [...previous, url]);
  const alt = (index: number) => images[index]?.alt || `Ảnh ${index + 1} của ${book.title}`;
  const available = current && !failed.includes(current.url);
  const navigation = images.length > 1
    ? <div className="book-gallery-nav">
      <button type="button" aria-label="Ảnh trước" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
      <span aria-live="polite">{selected + 1} / {images.length}</span>
      <button type="button" aria-label="Ảnh tiếp theo" onClick={() => move(1)}><ChevronRight size={20} /></button>
    </div> : null;

  return <section className="book-gallery" aria-label="Ảnh sách">
    <div className="book-gallery-frame">
      {available ? <button ref={openButton} className="book-gallery-open" type="button" aria-label="Phóng to ảnh"
        onClick={() => { dialog.current?.showModal(); setZoomed(true); }}>
        <img key={current.url} src={current.thumbnailUrl || current.url} alt={alt(selected)} decoding="async"
          onError={event => {
            if (event.currentTarget.getAttribute('src') !== current.url) event.currentTarget.src = current.url;
            else markFailed(current.url);
          }} />
        <Maximize2 size={20} aria-hidden="true" />
      </button> : <BookCover book={{ title: book.title }} />}
    </div>
    {navigation}
    {images.length > 1 && <div className="book-gallery-thumbs">
      {images.map((image, index) => <button key={image.url} type="button" aria-label={`Chọn ảnh ${index + 1}`}
        aria-pressed={selected === index} onClick={() => setSelected(index)}>
        <img src={image.thumbnailUrl || image.url} alt="" loading="lazy" decoding="async"
          onError={event => { event.currentTarget.hidden = true; }} />
        <span>{index + 1}</span>
      </button>)}
    </div>}
    <dialog ref={dialog} className="book-gallery-dialog" aria-label="Ảnh sách phóng to"
      onClose={() => { setZoomed(false); openButton.current?.focus(); }}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      onKeyDown={event => {
        if (images.length < 2) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}>
      <div className="book-gallery-zoom">
        <button type="button" className="book-gallery-close" aria-label="Đóng ảnh" onClick={() => dialog.current?.close()}>
          <X size={22} />
        </button>
        {zoomed && (available ? <img key={current.url} src={current.url} alt={alt(selected)}
          onError={() => markFailed(current.url)} /> : <p>Không thể tải ảnh này.</p>)}
        {navigation}
      </div>
    </dialog>
  </section>;
}
