import { api, API_BASE_URL } from './httpClient';
const backendOrigin = /^https?:\/\//i.test(API_BASE_URL) ? new URL(API_BASE_URL).origin : '';
export const coverUrl = (url?: string | null) => url?.startsWith('/uploads/') ? `${backendOrigin}${url}` : (url ?? '');
import type { Book, BookImage } from '../types';
export interface ApiEnvelope<T> { success: boolean; message: string; data: T; pagination?: { page: number; limit: number; total: number; totalPages: number } }
export interface BookGalleryData { coverImage: string | null; images: BookImage[] }
export interface BookReview { id: number; rating: number; comment: string | null; verifiedPurchase?: boolean | null; user: { name: string } }
export interface BackendBook { id: number; title: string; author: string; price: number; discountPrice?: number | null; coverImage?: string | null; images?: BookImage[]; isbn?: string | null; isActive?: boolean; description?: string | null; categoryId: number; category?: { name: string }; stock: number; rating?: number | null; publisher?: string | null; pages?: number | null; publicationYear?: number | null }
export const mapBook = (b: BackendBook): Book => ({
 id: String(b.id), title: b.title, author: b.author, price: b.discountPrice ?? b.price,
 originalPrice: b.discountPrice ? b.price : undefined, categoryId: String(b.categoryId),
 categoryName: b.category?.name, coverImage: coverUrl(b.coverImage), description: b.description ?? '',
 images: b.images?.map(image => ({ ...image, url: coverUrl(image.url), thumbnailUrl: coverUrl(image.thumbnailUrl) || null })),
 isbn: b.isbn ?? undefined,
 stock: b.stock, rating: b.rating ?? null, publisher: b.publisher ?? undefined, pages: b.pages ?? undefined,
 publishYear: b.publicationYear ?? undefined,
});
export async function fetchBooks(params: Record<string, string | number | undefined> = {}, admin = false) {
 const { data } = await api.get<ApiEnvelope<BackendBook[]>>(admin ? '/books/admin' : '/books', { params });
 return { books: data.data.map(mapBook), pagination: data.pagination };
}
export async function fetchBook(id: string) {
 const { data } = await api.get<ApiEnvelope<BackendBook & { reviews?: BookReview[] }>>(`/books/${id}`);
 return { ...mapBook(data.data), reviews: data.data.reviews ?? [] };
}
