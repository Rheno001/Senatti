import { z } from 'zod';
import env from '../config/env.js';
import { emailSchema } from '../utils/emailValidator.js';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  signAdminToken,
} from '../utils/auth.js';
import { authenticateAdmin } from '../services/adminAuth.service.js';

const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(200, 'Password is too long'),
});

// Lightweight in-memory per-IP rate limiter for admin login brute-force mitigation
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 15;
const loginAttempts = new Map();

function checkLoginRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);

  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return { allowed: true };
  }

  if (entry.count >= LOGIN_MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) };
  }

  entry.count += 1;
  return { allowed: true };
}

function getCookieOptions() {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/v1/admin',
    maxAge: ADMIN_SESSION_TTL_SECONDS * 1000,
  };
}

/**
 * POST /api/v1/admin/auth/login
 */
export async function loginAdmin(req, res, next) {
  try {
    if (!env.ADMIN_AUTH_SECRET || env.ADMIN_AUTH_SECRET.length < 32) {
      return res.status(503).json({
        status: 'error',
        statusCode: 503,
        message: 'Admin authentication is not configured on this server.',
      });
    }

    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const rate = checkLoginRateLimit(clientIp);
    if (!rate.allowed) {
      res.set('Retry-After', String(rate.retryAfterSeconds));
      return res.status(429).json({
        status: 'error',
        statusCode: 429,
        message: 'Too many login attempts. Please try again later.',
      });
    }

    const parsed = loginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid email and password.',
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        })),
      });
    }

    const authResult = await authenticateAdmin(parsed.data);

    if (authResult.status === 'invalid') {
      return res.status(401).json({
        status: 'error',
        statusCode: 401,
        message: 'Invalid email or password.',
      });
    }

    if (authResult.status === 'forbidden') {
      return res.status(403).json({
        status: 'error',
        statusCode: 403,
        message: 'This account does not have active admin access.',
      });
    }

    // Successful login clears failed attempt counter for this IP
    loginAttempts.delete(clientIp);

    const token = signAdminToken(
      {
        sub: authResult.admin.id,
        email: authResult.admin.email,
        role: authResult.admin.role,
      },
      env.ADMIN_AUTH_SECRET
    );

    res.cookie(ADMIN_SESSION_COOKIE, token, getCookieOptions());

    return res.status(200).json({
      status: 'success',
      data: {
        admin: authResult.admin,
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/v1/admin/auth/logout
 */
export function logoutAdmin(req, res) {
  const isProduction = env.NODE_ENV === 'production';
  res.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/v1/admin',
  });

  return res.status(200).json({
    status: 'success',
    message: 'Signed out successfully.',
  });
}

/**
 * GET /api/v1/admin/auth/me
 */
export function getAdminSession(req, res) {
  return res.status(200).json({
    status: 'success',
    data: {
      admin: req.admin,
    },
  });
}
