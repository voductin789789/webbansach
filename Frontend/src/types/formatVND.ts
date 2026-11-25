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

export const formatOrderVND = (value: number): string => orderFormatter.format(value);

export function formatLedgerVND(value: string): string {
  const [whole, fraction] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const trailing = fraction?.replace(/0+$/, '');
  return `${grouped}${trailing ? ',' + trailing : ''} ₫`;
}

export function lineMillisVND(price: number, quantity: number): bigint {
  const fixed = price.toFixed(3);
  if (!/^-?\d+\.\d{3}$/.test(fixed) || !Number.isSafeInteger(quantity)) return 0n;
  return BigInt(fixed.replace('.', '')) * BigInt(quantity);
}

export function formatMillisVND(millis: bigint): string {
  const value = (millis < 0n ? -millis : millis).toString().padStart(4, '0');
  return formatLedgerVND((millis < 0n ? '-' : '') + value.slice(0, -3) + '.' + value.slice(-3));
}
