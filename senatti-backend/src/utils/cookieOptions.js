import env from '../config/env.js';

export function sessionCookieOptions(path = '/api/v1', maxAge = 7 * 24 * 60 * 60 * 1000) {
  const production = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? 'none' : 'lax',
    path,
    maxAge,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function clearSessionCookieOptions(path = '/api/v1') {
  const { maxAge, ...options } = sessionCookieOptions(path);
  return options;
}
