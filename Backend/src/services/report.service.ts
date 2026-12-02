import ExcelJS from 'exceljs';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import { HttpError } from '../utils/httpError';

export function reportDates(from: string, to: string) {
  const start = new Date(`${from}T00:00:00+07:00`);
  const end = new Date(new Date(`${to}T00:00:00+07:00`).getTime() + 86_400_000);
  if (!(end > start) || end.getTime() - start.getTime() > 366 * 86_400_000) {
    throw new HttpError(400, 'Khoảng báo cáo tối đa 366 ngày.');
  }
  return { gte: start, lt: end };
}

const select = {
  orderCode: true, createdAt: true, orderStatus: true, paymentStatus: true, paymentMethod: true,
  codCollectedAt: true, totalPrice: true, totalPriceExact: true, shippingFee: true, voucherDiscount: true,
} as const;
type ReportRow = Prisma.OrderGetPayload<{ select: typeof select }>;

export async function revenueReport(createdAt: ReturnType<typeof reportDates>) {
  const rows = await prisma.order.findMany({ where: { createdAt }, select,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 10001 });
  if (rows.length > 10000) throw new HttpError(422, 'Có hơn 10.000 đơn. Hãy chọn khoảng ngày ngắn hơn.');
  let delivered = new Prisma.Decimal(0), paid = new Prisma.Decimal(0), cod = new Prisma.Decimal(0);
  for (const row of rows) {
    const total = orderTotal(row);
    if (row.orderStatus === 'DELIVERED') delivered = delivered.plus(total);
    if (row.orderStatus === 'CANCELLED' || row.paymentStatus !== 'PAID') continue;
    paid = paid.plus(total);
    if (row.paymentMethod === 'COD' && row.codCollectedAt) cod = cod.plus(total);
  }
  return { rows, totals: { orders: rows.length, delivered: delivered.toFixed(), paid: paid.toFixed(), cod: cod.toFixed() } };
}

const orderTotal = (row: ReportRow) => row.totalPriceExact ?? new Prisma.Decimal(row.totalPrice.toString());
const excelMoney = (value: string) => value.replace(/[^\d]/g, '').length <= 15 ? Number(value) : value;

export async function revenueWorkbook(report: Awaited<ReturnType<typeof revenueReport>>) {
  const workbook = new ExcelJS.Workbook();
  const summary = workbook.addWorksheet('Tổng hợp');
  summary.addRows([
    ['Chỉ tiêu', 'Giá trị'],
    ['Số đơn', report.totals.orders],
    ['Giá trị đã giao', excelMoney(report.totals.delivered)],
    ['Giá trị đã thanh toán', excelMoney(report.totals.paid)],
    ['COD đã xác nhận', excelMoney(report.totals.cod)],
  ]);
  const orders = workbook.addWorksheet('Đơn hàng');
  orders.addRow(['Mã đơn', 'Ngày tạo (VN)', 'Trạng thái', 'Thanh toán', 'Phí giao hàng', 'Giảm giá', 'Tổng tiền']);
  const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });
  for (const row of report.rows) orders.addRow([
    row.orderCode, date.format(row.createdAt), row.orderStatus, row.paymentStatus,
    excelMoney(row.shippingFee.toFixed()), excelMoney(row.voucherDiscount.toFixed()), excelMoney(orderTotal(row).toFixed()),
  ]);
  for (const sheet of [summary, orders]) {
    sheet.getRow(1).font = { bold: true };
    for (const column of sheet.columns) column.width = 25;
  }
  orders.getColumn(1).width = 45;
  return workbook.xlsx.writeBuffer();
}
