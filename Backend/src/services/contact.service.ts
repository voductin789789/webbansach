import { createHash } from 'node:crypto';
import type { ContactCategory, ContactStatus } from '@prisma/client';
import prisma from '../config/prisma';
import { mailSettings } from '../config/env';
import { HttpError } from '../utils/httpError';
import { sendEmail } from './mail.service';

export function listContacts(status?: ContactStatus, before?: number) {
  return prisma.contactMessage.findMany({
    where: { status, ...(before ? { id: { lt: before } } : {}) },
    orderBy: { id: 'desc' }, take: 30,
  });
}

export async function updateContact(id: number, version: number, category: ContactCategory, status: ContactStatus) {
  return prisma.$transaction(async tx => {
    const result = await tx.contactMessage.updateMany({
      where: { id, version }, data: { category, status, version: { increment: 1 } },
    });
    const contact = await tx.contactMessage.findUnique({ where: { id } });
    if (!contact) throw new HttpError(404, 'Không tìm thấy liên hệ.');
    if (!result.count) throw new HttpError(409, 'Liên hệ đã được cập nhật. Hãy tải lại.');
    return contact;
  });
}

export async function replyToContact(id: number, version: number, reply: string, actorId: number, notifyEmail: boolean) {
  const saved = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM contact_messages WHERE id = ${id} FOR UPDATE`;
    const contact = await tx.contactMessage.findUnique({ where: { id } });
    if (!contact) throw new HttpError(404, 'Không tìm thấy liên hệ.');
    if (contact.reply === reply) return { contact, written: false };
    if (contact.repliedAt || contact.version !== version) {
      throw new HttpError(409, 'Liên hệ đã được cập nhật hoặc đã có phản hồi.');
    }
    const updated = await tx.contactMessage.update({
      where: { id }, data: {
        reply, repliedAt: new Date(), repliedById: actorId, status: 'RESOLVED', version: { increment: 1 },
      },
    });
    return { contact: updated, written: true };
  });
  const { contact, written } = saved;
  if (!notifyEmail || !written) return { ...contact, notification: 'NOT_REQUESTED' };
  const settings = mailSettings();
  if (!settings || settings.provider === 'local') return { ...contact, notification: 'UNAVAILABLE' };
  const key = createHash('sha256').update(JSON.stringify([id, contact.email, contact.createdAt, reply])).digest('hex');
  try {
    await sendEmail(settings, { to: contact.email, subject: 'Phản hồi từ BookStore', text: reply }, `contact/${key}`);
    return { ...contact, notification: 'ACCEPTED' };
  } catch {
    return { ...contact, notification: 'UNCONFIRMED' };
  }
}
