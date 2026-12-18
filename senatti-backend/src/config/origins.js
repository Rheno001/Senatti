import env from './env.js';

const configuredOrigins = [
  'https://admin.senatti.co',
  'https://admin-senatti.netlify.app',
  'https://shop.senatti.co',
  'https://shopsenatti.netlify.app',
  'https://senatti.co',
  'https://www.senatti.co',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  env.FRONTEND_URL,
  env.ADMIN_URL,
  env.CORS_ALLOWED_ORIGINS,
];

function normalizeOrigin(origin) {
  if (typeof origin !== 'string' || !origin.trim()) return null;
  try {
    return new URL(origin).origin;
  } catch {
    return null;
  }
}

export const allowedOrigins = new Set(
  configuredOrigins
    .flatMap((value) => (typeof value === 'string' ? value.split(',') : []))
    .map(normalizeOrigin)
    .filter(Boolean)
);

export function isAllowedOrigin(origin) {
  const normalized = normalizeOrigin(origin);
  return Boolean(normalized && allowedOrigins.has(normalized));
}
