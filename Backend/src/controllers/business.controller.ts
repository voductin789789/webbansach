import type { Response } from 'express';
import { z } from 'zod';
import type { AuthRequest } from '../types';
import { sendSuccess } from '../utils/response';
import * as customer from '../services/customer-tools.service';
import * as contact from '../services/contact.service';
import { receiveStock, stockHistory, returnableItems, receiveReturnedItem } from '../services/stock.service';

const id = z.coerce.number().int().min(1).max(2_147_483_647);
const version = z.number().int().min(0).max(2_147_483_646);
const status = z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']);
const category = z.enum(['GENERAL', 'SALES', 'ORDER', 'PRODUCT', 'FEEDBACK']);
const page = z.object({ before: id.optional() });
const quantity = z.number().int().min(1).max(2_147_483_647);

export const businessController = {
  async wishlist(req: AuthRequest, res: Response) {
    sendSuccess(res, await customer.listWishlist(req.user!.id, page.parse(req.query).before));
  },
  async addWishlist(req: AuthRequest, res: Response) {
    await customer.saveWishlistItem(req.user!.id, id.parse(req.params.id));
    sendSuccess(res, null);
  },
  async removeWishlist(req: AuthRequest, res: Response) {
    await customer.removeWishlistItem(req.user!.id, id.parse(req.params.id));
    sendSuccess(res, null);
  },
  async reviewEligibility(req: AuthRequest, res: Response) {
    sendSuccess(res, await customer.reviewEligibility(req.user!.id, id.parse(req.params.id)));
  },
  async saveReview(req: AuthRequest, res: Response) {
    const input = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().max(2000).default(''),
    }).strict().parse(req.body);
    sendSuccess(res, await customer.saveReview(req.user!.id, id.parse(req.params.id), input.rating, input.comment));
  },
  async reviews(req: AuthRequest, res: Response) {
    sendSuccess(res, await customer.listReviews(page.parse(req.query).before));
  },
  async moderateReview(req: AuthRequest, res: Response) {
    const { isHidden } = z.object({ isHidden: z.boolean() }).strict().parse(req.body);
    sendSuccess(res, await customer.moderateReview(id.parse(req.params.id), isHidden));
  },
  async contacts(req: AuthRequest, res: Response) {
    const query = page.extend({ status: status.optional() }).parse(req.query);
    sendSuccess(res, await contact.listContacts(query.status, query.before));
  },
  async updateContact(req: AuthRequest, res: Response) {
    const input = z.object({ version, category, status }).strict().parse(req.body);
    sendSuccess(res, await contact.updateContact(id.parse(req.params.id), input.version, input.category, input.status));
  },
  async reply(req: AuthRequest, res: Response) {
    const input = z.object({ version, reply: z.string().trim().min(1).max(3000), notifyEmail: z.boolean().default(false) }).strict().parse(req.body);
    sendSuccess(res, await contact.replyToContact(id.parse(req.params.id), input.version, input.reply, req.user!.id, input.notifyEmail));
  },
  async receive(req: AuthRequest, res: Response) {
    const input = z.object({
      quantity,
      note: z.string().trim().max(255).optional(),
    }).strict().parse(req.body);
    sendSuccess(res, await receiveStock(id.parse(req.params.id), input.quantity, req.user!.id, input.note), undefined, 201);
  },
  async movements(req: AuthRequest, res: Response) {
    const query = page.extend({ bookId: id.optional() }).parse(req.query);
    sendSuccess(res, await stockHistory(query.bookId, query.before));
  },
  async returnable(req: AuthRequest, res: Response) {
    sendSuccess(res, await returnableItems(id.parse(req.params.id)));
  },
  async receiveReturn(req: AuthRequest, res: Response) {
    const input = z.object({
      bookId: quantity, quantity, expectedReturned: version, note: z.string().trim().min(1).max(255),
    }).strict().parse(req.body);
    sendSuccess(res, await receiveReturnedItem(id.parse(req.params.id), input.bookId, input.quantity,
      input.expectedReturned, req.user!.id, input.note), undefined, 201);
  },
};
