import { z } from 'zod';

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

const inputPassword = z.string()
  .min(1, 'Cần nhập mật khẩu')
  .refine(
    password =>
      Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES,
    'Mật khẩu tối đa 72 byte UTF-8.',
  );

const newPassword = inputPassword.refine(
  password => [...password].length >= MIN_PASSWORD_LENGTH,
  `Mật khẩu mới cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`,
);

// Đăng ký.
export const registerSchema = z.object({
  name: z.string().min(
    2,
    'Tên người dùng phải có ít nhất 2 ký tự'
  ),
  email: z.string().trim().toLowerCase()
    .email('Email không đúng định dạng'),
  password: newPassword,
  phone: z.string().optional(),
  address: z.string().optional(),
});

// Đăng nhập.
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase()
    .email('Email không đúng định dạng'),
  password: inputPassword,
});

// Đổi mật khẩu.
export const changePasswordSchema = z.object({
  currentPassword: inputPassword,
  newPassword,
});

// Gửi yêu cầu khôi phục.
export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().max(191)
    .email('Email không đúng định dạng'),
});

// Khôi phục bằng mã xác minh.
export const resetPasswordSchema = z.object({
  token: z.string().regex(
    /^[1-9]\d{0,9}\.[1-9]\d{9,12}\.[A-Za-z0-9_-]{43}$/,
    'Liên kết đặt lại không hợp lệ'
  ),
  newPassword,
});

// Mô phỏng khôi phục mật khẩu cho tài khoản demo.
export const demoResetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().max(191)
    .email('Email không đúng định dạng'),

  newPassword,

  confirmPassword: newPassword,

}).refine(
  data => data.newPassword === data.confirmPassword,
  {
    message: 'Hai mật khẩu không khớp.',
    path: ['confirmPassword'],
  }
);

export type DemoResetPasswordInput =
  z.infer<typeof demoResetPasswordSchema>;

export type ResetPasswordInput =
  z.infer<typeof resetPasswordSchema>;

// Chính sách mật khẩu Admin.
export function meetsAdminPasswordPolicy(
  password: string
): boolean {
  if (process.env.NODE_ENV === 'development') {
    return [...password].length >= MIN_PASSWORD_LENGTH
      && Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES
      && password === password.trim();
  }

  return password.length >= 16
    && Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES
    && password === password.trim()
    && /[A-Za-z]/.test(password)
    && /[0-9]/.test(password);
}

export type ChangePasswordInput =
  z.infer<typeof changePasswordSchema>;

// Khóa tài khoản.
export const lockAccountSchema = z.object({
  locked: z.boolean(),
});

// Cập nhật thông tin cá nhân.
export const updateProfileSchema = z.object({
  name: z.string().min(
    2,
    'Tên người dùng phải có ít nhất 2 ký tự'
  ).optional(),

  phone: z.string().optional(),
  address: z.string().optional(),
  avatar: z.string().optional(),
});

export type RegisterInput =
  z.infer<typeof registerSchema>;

export type LoginInput =
  z.infer<typeof loginSchema>;

export type UpdateProfileInput =
  z.infer<typeof updateProfileSchema>;