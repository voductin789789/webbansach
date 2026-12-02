import nodemailer from 'nodemailer';
import { z } from 'zod';
import type { MailSettings } from '../config/env';

type Email = { to: string; subject: string; text: string };
const localInbox: (Email & { id: number; expiresAt: number })[] = [];
let nextMailId = 0;

export function readLocalInbox() {
  const now = Date.now();
  while (localInbox.length && localInbox[0].expiresAt <= now) localInbox.shift();
  return localInbox.slice().reverse();
}

export function removeLocalMail(id: number) {
  const index = localInbox.findIndex(email => email.id === id);
  if (index !== -1) localInbox.splice(index, 1);
}

export async function sendEmail(settings: MailSettings, email: Email, key?: string) {
  if (settings.provider === 'local') {
    if (process.env.NODE_ENV !== 'development') throw new Error('Local inbox disabled');
    const id = ++nextMailId;
    localInbox.push({ ...email, id, expiresAt: Date.now() + 15 * 60_000 });
    if (localInbox.length > 100) localInbox.shift();
    setTimeout(() => removeLocalMail(id), 15 * 60_000).unref();
    return;
  }
  const signal = AbortSignal.timeout(8000);
  if (settings.provider === 'gmail') {
    const address = z.email().parse(email.to);
    const transport = nodemailer.createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { user: settings.user, pass: settings.appPassword },
      disableFileAccess: true, disableUrlAccess: true,
    });
    const result = await transport.sendMail({
      ...email, from: { name: 'BookStore', address: settings.user },
      to: { name: '', address }, signal,
    });
    if (!result.accepted.length || result.rejected.length) throw new Error('Email provider rejected delivery');
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json',
      ...(key && { 'Idempotency-Key': key }),
    },
    body: JSON.stringify({ from: settings.from, ...email, to: [email.to] }),
    signal,
    redirect: 'error',
  });
  if (response.body) await response.body.cancel();
  if (!response.ok) throw new Error('Email provider rejected delivery');
}
