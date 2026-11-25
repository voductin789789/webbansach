import { Prisma } from '@prisma/client';
import { HttpError } from './httpError';

// Keep three decimal places for existing fractional VND prices and the numeric API contract.
export const maxVnd = 4_000_000_000_000;
export const decimalVnd = (value: number) =>
  new Prisma.Decimal(value.toString()).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);

export function quotedPrice(price: number) {
  const amount = decimalVnd(price);
  if (!amount.isPositive() || amount.greaterThan(maxVnd)) {
    throw new HttpError(422, 'Giá sách nằm ngoài giới hạn hỗ trợ.');
  }
  return amount;
}
