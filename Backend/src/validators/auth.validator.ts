import { z } from 'zod';

const inputPassword = z.string().min(1, 'Cần nhập mật khẩu').refine(
  password => Buffer.byteLength(password, 'utf8') <= 72,
  'Mật khẩu tối đa 72 byte UTF-8.',
);

const newPassword = inputPassword.refine(
  password => [...password].length >= 15,
  'Mật khẩu mới cần ít nhất 15 ký tự.',
);

export const registerSchema = z.object({
  name: z.string().min(2, 'Tên người dùng phải có ít nhất 2 ký tự'),
  email: z.string().trim().toLowerCase().email('Email không đúng định dạng'),
  password: newPassword,
  phone: z.string().optional(),
  address: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không đúng định dạng'),
  password: inputPassword,
});

export const changePasswordSchema = z.object({ currentPassword: inputPassword, newPassword });
export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().max(191).email('Email không đúng định dạng'),
});
export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[1-9]\d{0,9}\.[1-9]\d{9,12}\.[A-Za-z0-9_-]{43}$/, 'Liên kết đặt lại không hợp lệ'),
  newPassword,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export function meetsAdminPasswordPolicy(password: string): boolean {
  return password.length >= 16 && Buffer.byteLength(password, 'utf8') <= 72
    && password === password.trim() && /[A-Za-z]/.test(password) && /[0-9]/.test(password);
}

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export const lockAccountSchema = z.object({ locked: z.boolean() });

export const updateProfileSchema = z.object({
  name: z.string().min(2, 'Tên người dùng phải có ít nhất 2 ký tự').optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  avatar: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

