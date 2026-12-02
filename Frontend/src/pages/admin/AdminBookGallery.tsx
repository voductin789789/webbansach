import { useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { api } from '../../api/httpClient';
import { coverUrl, type ApiEnvelope, type BookGalleryData } from '../../api/bookApi';
import type { BookImage } from '../../types';

const empty = { alt: '', sourceUrl: '', rights: '' };

export default function AdminBookGallery({ bookId, gallery, onUpdate }: {
  bookId: number; gallery: BookGalleryData; onUpdate: (value: BookGalleryData) => void;
}) {
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [fields, setFields] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);
  const base = `/books/${bookId}/images`;
  const start = (image?: BookImage) => {
    setFields(image ? { alt: image.alt ?? '', sourceUrl: image.sourceUrl ?? '', rights: image.rights ?? '' } : empty);
    setFile(null);
    setError('');
    setEditing(image ? image.id : 'new');
  };

  async function save(method: 'post' | 'patch' | 'delete', url: string, data?: FormData | { makeCover: boolean }) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const response = await api.request<ApiEnvelope<BookGalleryData>>({
        method, url, data, signal: controller.signal,
        headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
      });
      if (controller.signal.aborted) return;
      onUpdate(response.data.data);
      setEditing(null);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(isAxiosError<{ message?: string }>(cause)
        ? cause.response?.data?.message ?? 'Không thể cập nhật ảnh.'
        : 'Không thể cập nhật ảnh.');
    } finally {
      request.current = undefined;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function submit() {
    if (editing === null) return;
    if ((editing === 'new' && !file) || (file && !fields.rights.trim())) {
      setError('Cần chọn ảnh và ghi rõ quyền sử dụng.');
      return;
    }
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.append(key, value);
    if (file) data.append('image', file);
    void save(editing === 'new' ? 'post' : 'patch', editing === 'new' ? base : `${base}/${editing}`, data);
  }

  return <fieldset disabled={busy} style={{ marginTop: 12, maxWidth: 550 }}>
    <legend>Ảnh sách</legend>
    <button type="button" onClick={() => start()} disabled={gallery.images.length >= 5}>Thêm ảnh sách</button>
    {error && <p role="alert">{error}</p>}
    <ul style={{ padding: 0, listStyle: 'none' }}>
      {gallery.images.map((image, index) => <li key={image.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <img width={38} height={50} style={{ objectFit: 'contain' }} loading="lazy" decoding="async"
          src={coverUrl(image.thumbnailUrl || image.url)} alt={image.alt || `Ảnh sách ${index + 1}`}
          onError={event => { event.currentTarget.hidden = true; }} />
        <span>{image.alt || `Ảnh ${index + 1}`}</span>
        {image.url === gallery.coverImage ? <strong>Ảnh bìa</strong>
          : <button type="button" onClick={() => void save('patch', `${base}/${image.id}`, { makeCover: true })}>Đặt làm bìa</button>}
        <button type="button" onClick={() => start(image)}>Sửa ảnh</button>
        <button type="button" onClick={() => {
          if (window.confirm('Xóa ảnh này khỏi sách?')) void save('delete', `${base}/${image.id}`);
        }}>Xóa ảnh</button>
      </li>)}
    </ul>
    {editing !== null && <div key={editing} style={{ display: 'grid', gap: 8 }}>
      <label>{editing === 'new' ? 'Tệp ảnh sách' : 'Tệp ảnh thay thế'} <input type="file"
        accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => {
          const selected = event.target.files?.[0] ?? null;
          setFile(selected);
          if (selected && editing !== 'new') setFields(current => ({ ...current, sourceUrl: '', rights: '' }));
        }} /></label>
      <label>Mô tả ảnh <input maxLength={191} value={fields.alt} onChange={event => setFields({ ...fields, alt: event.target.value })} /></label>
      <label>Nguồn ảnh <input type="url" maxLength={512} value={fields.sourceUrl} onChange={event => setFields({ ...fields, sourceUrl: event.target.value })} /></label>
      <label>Quyền sử dụng ảnh <input maxLength={191} value={fields.rights} onChange={event => setFields({ ...fields, rights: event.target.value })} /></label>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={submit}>Lưu ảnh</button>
        <button type="button" onClick={() => setEditing(null)}>Hủy sửa ảnh</button>
      </div>
    </div>}
  </fieldset>;
}
