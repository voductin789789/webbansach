import { api } from './httpClient';
import type { CartItem } from '../types';
import type { RequestSession } from './session';

const result = (response: {data: {data: CartItem[]}}) => response.data.data;
export const getCart = async (bookstoreSession: RequestSession) => result(await api.get('/cart', {bookstoreSession}));
export const addCartItem = async (bookId: string, quantity: number, bookstoreSession: RequestSession) => result(await api.post('/cart/items', {bookId: Number(bookId), quantity}, {bookstoreSession}));
export const setCartQuantity = async (bookId: string, quantity: number, bookstoreSession: RequestSession) => result(await api.patch(`/cart/items/${encodeURIComponent(bookId)}`, {quantity}, {bookstoreSession}));
export const deleteCartItem = async (bookId: string, bookstoreSession: RequestSession) => result(await api.delete(`/cart/items/${encodeURIComponent(bookId)}`, {bookstoreSession}));
export const mergeGuestCart = async (items: CartItem[], bookstoreSession: RequestSession) => result(await api.post('/cart/merge', {items: items.map(i => ({bookId: Number(i.bookId), quantity: i.quantity}))}, {bookstoreSession}));
