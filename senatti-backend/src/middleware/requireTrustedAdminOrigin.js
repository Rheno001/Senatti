import { isAllowedOrigin } from '../config/origins.js';
import { ADMIN_SESSION_COOKIE, parseCookies } from '../utils/auth.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CORS controls response readability, not whether a cross-site browser request
 * is sent. For unsafe admin requests, reject untrusted Origins. A browser that
 * sends the admin cookie must also send a trusted Origin; non-browser bearer
 * integrations remain supported without an Origin header.
 */
export default function requireTrustedAdminOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin');
  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({
      status: 'error',
      statusCode: 403,
      message: 'This request origin is not allowed.',
    });
  }

  const cookies = parseCookies(req.headers.cookie);
  const hasSessionCookie = Boolean(cookies[ADMIN_SESSION_COOKIE]);
  const hasBearerToken = /^Bearer\s+\S+$/i.test(req.get('authorization') || '');
  if (hasSessionCookie && !hasBearerToken && !origin) {
    return res.status(403).json({
      status: 'error',
      statusCode: 403,
      message: 'A trusted Origin is required for cookie-authenticated changes.',
    });
  }

  return next();
}
