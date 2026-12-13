const WINDOW_MS = 15 * 60 * 1000;

/**
 * Creates a lightweight per-key sliding/fixed-window rate limiter middleware.
 */
export function createRateLimiter({
  windowMs = WINDOW_MS,
  maxAttempts = 15,
  message = 'Too many requests. Please try again later.',
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || 'unknown',
} = {}) {
  const attempts = new Map();

  function check(key) {
    const now = Date.now();
    const entry = attempts.get(key);
    if (!entry || now > entry.resetAt) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true };
    }
    if (entry.count >= maxAttempts) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }
    entry.count += 1;
    return { allowed: true };
  }

  function middleware(req, res, next) {
    const result = check(keyGenerator(req));
    if (!result.allowed) {
      res.set('Retry-After', String(result.retryAfterSeconds));
      return res.status(429).json({
        status: 'error',
        statusCode: 429,
        message,
      });
    }
    return next();
  }

  middleware.reset = () => attempts.clear();
  return middleware;
}
