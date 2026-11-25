import 'dotenv/config';
import { isIP } from 'node:net';

export function clientOrigins(): string[] {
  return (process.env.CLIENT_URL ?? '').split(',').map(value => value.trim()).filter(Boolean).map(value => {
    try {
      const url = new URL(value);
      if (['http:', 'https:'].includes(url.protocol) && [url.origin, url.origin + '/'].includes(value)) {
        return url.origin;
      }
    } catch {
      // Report the configuration key only.
    }
    throw new Error('CLIENT_URL phải là danh sách origin HTTP(S) phân cách bằng dấu phẩy.');
  });
}

export function integerSetting(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const value = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${name} phải là số nguyên từ ${min} đến ${max}.`);
  }
  return value;
}

export function trustedProxies(): string[] {
  const ranges = (process.env.TRUSTED_PROXY_CIDRS ?? '').split(',').map(value => value.trim()).filter(Boolean);
  for (const range of ranges) {
    const [address, prefix, extra] = range.split('/');
    const family = isIP(address);
    if (!family || extra !== undefined ||
      (prefix !== undefined && (!/^\d+$/.test(prefix) || Number(prefix) < 1 || Number(prefix) > (family === 4 ? 32 : 128)))) {
      throw new Error('TRUSTED_PROXY_CIDRS phải chứa địa chỉ IP hoặc CIDR của proxy tin cậy.');
    }
  }
  return ranges;
}

export function requireJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  const placeholder = /^(?:change[\s_-]*me|replace(?:[\s_-]*me|[\s_-]*with)|placeholder|your[\s_-]|thay[\s_-]*bang|doi[\s_-]*chuoi[\s_-]*nay)/i;

  if (
    !secret ||
    secret !== secret.trim() ||
    Buffer.byteLength(secret, 'utf8') < 32 ||
    new Set(secret).size < 8 ||
    placeholder.test(secret)
  ) {
    throw new Error('JWT_SECRET phải là khóa riêng có ít nhất 32 byte và không được dùng giá trị mẫu.');
  }

  return secret;
}

export function requireDatabaseUrl(): string {
  const value = process.env.DATABASE_URL;
  const message = 'DATABASE_URL phải là URL MySQL hợp lệ có máy chủ, tên người dùng và tên database.';
  if (!value || value !== value.trim()) throw new Error(message);

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(message);
  }

  if (url.protocol !== 'mysql:' || !url.hostname || !url.username || url.pathname.length <= 1) {
    throw new Error(message);
  }

  return value;
}

export function passwordResetSettings() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.PASSWORD_RESET_FROM?.trim();
  const site = process.env.PASSWORD_RESET_SITE_URL?.trim();
  if (!apiKey || !from || !site) return undefined;

  const url = URL.parse(site);
  if (!url || (site !== url.origin && site !== url.origin + '/')) return undefined;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return undefined;

  return { apiKey, from, siteOrigin: url.origin };
}

export function passwordResetAdminAllowed(email: string): boolean {
  return (process.env.PASSWORD_RESET_ADMIN_EMAILS ?? '').split(',')
    .some(value => value.trim().toLowerCase() === email.toLowerCase());
}
