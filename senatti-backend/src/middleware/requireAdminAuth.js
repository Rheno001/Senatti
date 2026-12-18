import env from '../config/env.js';
import {
  ADMIN_SESSION_COOKIE,
  parseCookies,
  verifyAdminToken,
} from '../utils/auth.js';
import { getActiveAdminById } from '../services/adminAuth.service.js';

/**
 * Extracts the admin session token from HttpOnly cookie or Bearer Authorization header.
 */
function extractToken(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[ADMIN_SESSION_COOKIE]) {
    return cookies[ADMIN_SESSION_COOKIE];
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

/**
 * Middleware enforcing authenticated, active admin access on protected routes.
 */
export async function requireAdminAuth(req, res, next) {
  try {
    if (!env.ADMIN_AUTH_SECRET || env.ADMIN_AUTH_SECRET.length < 32) {
      return res.status(503).json({
        status: 'error',
        statusCode: 503,
        message: 'Admin authentication is not configured on this server.',
      });
    }

    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        status: 'error',
        statusCode: 401,
        message: 'Authentication required.',
      });
    }

    const payload = verifyAdminToken(token, env.ADMIN_AUTH_SECRET);
    if (!payload || !payload.sub || payload.role !== 'admin') {
      return res.status(401).json({
        status: 'error',
        statusCode: 401,
        message: 'Session is invalid or has expired.',
      });
    }

    const admin = await getActiveAdminById(payload.sub);
    if (!admin) {
      return res.status(403).json({
        status: 'error',
        statusCode: 403,
        message: 'Admin access is denied.',
      });
    }

    req.admin = admin;
    return next();
  } catch (error) {
    return next(error);
  }
}

export default requireAdminAuth;
