import { Router } from 'express';
import { z } from 'zod';
import prisma from '../config/prisma';
import { authMiddleware } from '../middlewares/auth.middleware';
import { roleMiddleware } from '../middlewares/role.middleware';
import type { AuthRequest } from '../types';
import { sendSuccess } from '../utils/response';
import { addressInput, voucherCode } from '../validators/commerce.validator';
import { deleteAddress, listAddresses, saveAddress } from '../services/commerce.service';
import { reportDates, revenueReport, revenueWorkbook } from '../services/report.service';

const id = z.coerce.number().int().min(1).max(2_147_483_647);
export const addressRoutes = Router();
addressRoutes.use(authMiddleware, roleMiddleware('CUSTOMER'));
addressRoutes.get('/', async (req: AuthRequest, res) => { sendSuccess(res, await listAddresses(req.user!.id)); });
addressRoutes.post('/', async (req: AuthRequest, res) => {
  sendSuccess(res, await saveAddress(req.user!.id, addressInput.parse(req.body)), undefined, 201);
});
addressRoutes.put('/:id', async (req: AuthRequest, res) => {
  sendSuccess(res, await saveAddress(req.user!.id, addressInput.parse(req.body), id.parse(req.params.id)));
});
addressRoutes.delete('/:id', async (req: AuthRequest, res) => {
  await deleteAddress(req.user!.id, id.parse(req.params.id));
  sendSuccess(res, null);
});

export const adminCommerceRoutes = Router();
const voucher = z.object({
  code: voucherCode, kind: z.enum(['FIXED', 'PERCENT']), value: z.number().int().positive().max(2_147_483_647),
  minimumSubtotal: z.number().int().nonnegative().max(2_147_483_647), usageLimit: z.number().int().positive().max(1_000_000),
  startsAt: z.iso.datetime(), expiresAt: z.iso.datetime(), isActive: z.boolean().default(true),
}).strict().refine(value => Date.parse(value.startsAt) < Date.parse(value.expiresAt) && (value.kind !== 'PERCENT' || value.value <= 100));
adminCommerceRoutes.get('/vouchers', async (req, res) => {
  const before = id.optional().parse(req.query.before);
  sendSuccess(res, await prisma.voucher.findMany({ where: before ? { id: { lt: before } } : {}, orderBy: { id: 'desc' }, take: 50 }));
});
adminCommerceRoutes.post('/vouchers', async (req, res) => {
  const value = voucher.parse(req.body);
  const { startsAt, expiresAt, ...data } = value;
  sendSuccess(res, await prisma.voucher.create({ data: { ...data, startsAt: new Date(startsAt), expiresAt: new Date(expiresAt) } }), undefined, 201);
});
adminCommerceRoutes.patch('/vouchers/:id', async (req, res) => {
  const data = z.object({ isActive: z.boolean() }).strict().parse(req.body);
  sendSuccess(res, await prisma.voucher.update({ where: { id: id.parse(req.params.id) }, data }));
});

const reportQuery = z.object({ from: z.iso.date(), to: z.iso.date() });
adminCommerceRoutes.get('/reports/revenue', async (req, res) => {
  const { from, to } = reportQuery.parse(req.query);
  sendSuccess(res, (await revenueReport(reportDates(from, to))).totals);
});
adminCommerceRoutes.get('/reports/revenue.xlsx', async (req, res) => {
  const { from, to } = reportQuery.parse(req.query);
  const report = await revenueReport(reportDates(from, to));
  const workbook = await revenueWorkbook(report);
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.attachment(`doanh-thu-${from}-${to}.xlsx`).send(Buffer.from(workbook));
});
