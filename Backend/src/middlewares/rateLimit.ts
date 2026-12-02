import { rateLimit } from 'express-rate-limit';
import { integerSetting } from '../config/env';
import { sendError } from '../utils/response';

const windowMs = integerSetting('RATE_LIMIT_WINDOW_MS', 900_000, 1_000, 86_400_000);

function limitRoute(setting: string, fallback: number) {
  return rateLimit({
    windowMs,
    limit: integerSetting(setting, fallback, 1, 100_000),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => { sendError(res, 'Quá nhiều yêu cầu. Vui lòng thử lại sau.', 429); },
  });
}

export const loginLimiter = limitRoute('RATE_LIMIT_LOGIN', 10);
export const registerLimiter = limitRoute('RATE_LIMIT_REGISTER', 5);
export const contactLimiter = limitRoute('RATE_LIMIT_CONTACT', 5);
export const forgotPasswordLimiter = limitRoute('RATE_LIMIT_FORGOT_PASSWORD', 5);
export const resetPasswordLimiter = limitRoute('RATE_LIMIT_RESET_PASSWORD', 10);
