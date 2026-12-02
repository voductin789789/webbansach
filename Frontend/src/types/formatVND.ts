// src/types/formatVND.ts

/**
 * Format số tiền thành chuỗi tiền tệ Việt Nam (Ví dụ: 120.000 ₫)
 */
export const formatVND = (value: number | undefined | null): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return '0 ₫';
  }
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 3,
  }).format(value);
};

export default formatVND;

const orderFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency', currency: 'VND', maximumFractionDigits: 20,
});

export const formatOrderVND = (value: number, exact?: string | null): string =>
  exact == null ? orderFormatter.format(value) : formatLedgerVND(exact);

export function formatLedgerVND(value: string): string {
  const [whole, fraction] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const trailing = fraction?.replace(/0+$/, '');
  return `${grouped}${trailing ? ',' + trailing : ''} ₫`;
}

export function lineMillisVND(price: number | string, quantity: number): bigint {
  const amount = typeof price === 'number' ? price.toFixed(3) : price;
  if (!/^-?\d+(?:\.\d{1,3})?$/.test(amount) || !Number.isSafeInteger(quantity)) return 0n;
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole + fraction.padEnd(3, '0')) * BigInt(quantity);
}

export function formatMillisVND(millis: bigint): string {
  const value = (millis < 0n ? -millis : millis).toString().padStart(4, '0');
  return formatLedgerVND((millis < 0n ? '-' : '') + value.slice(0, -3) + '.' + value.slice(-3));
}
