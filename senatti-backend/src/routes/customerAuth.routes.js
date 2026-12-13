import { Router } from 'express';
import requireCustomerAuth from '../middleware/requireCustomerAuth.js';
import {
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetCustomerPassword,
} from '../controllers/customerAuth.controller.js';
import { createRateLimiter } from '../utils/rateLimiter.js';

const router = Router();

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 15,
  message: 'Too many login attempts. Please try again later.',
});

const forgotPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 5,
  message: 'Too many password reset requests. Please try again later.',
});

const resetPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Too many password reset attempts. Please try again later.',
});

router.post('/register', register);
router.post('/login', loginRateLimiter, login);
router.post('/forgot-password', forgotPasswordRateLimiter, forgotPassword);
router.post('/reset-password', resetPasswordRateLimiter, resetCustomerPassword);
router.post('/logout', requireCustomerAuth, logout);
router.get('/me', requireCustomerAuth, me);

export default router;
