import rateLimit from 'express-rate-limit';

const message = {
  success: false,
  message: 'محاولات كثيرة جداً، يرجى المحاولة بعد قليل / Too many attempts, please try again later',
};

// Counts only failed attempts: a normal user signing in is never blocked.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message,
});

export const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message,
});
