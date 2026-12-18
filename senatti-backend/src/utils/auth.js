import crypto from 'node:crypto';

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const DUMMY_SALT = '00112233445566778899aabbccddeeff';
export const ADMIN_SESSION_COOKIE = 'senatti_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
export const CUSTOMER_SESSION_COOKIE = 'senatti_customer_session';

/**
 * Hashes a plaintext password using scrypt with a unique random 16-byte salt.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash in constant time.
 */
export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }

  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }

  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) {
    return false;
  }

  try {
    const expected = Buffer.from(hashHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length, SCRYPT_PARAMS);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/**
 * Executes a constant-work scrypt computation to mitigate timing-based user enumeration.
 */
export function performDummyPasswordCheck(password) {
  crypto.scryptSync(String(password || ''), DUMMY_SALT, SCRYPT_KEYLEN, SCRYPT_PARAMS);
}

/**
 * Signs an HMAC-SHA256 admin session token with expiration.
 */
export function signAdminToken(payload, secret, ttlSeconds = ADMIN_SESSION_TTL_SECONDS) {
  if (!secret || secret.length < 32) {
    throw new Error('ADMIN_AUTH_SECRET must be at least 32 characters.');
  }

  const now = Math.floor(Date.now() / 1000);
  const body = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };

  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 signed admin session token and returns its payload or null.
 */
export function verifyAdminToken(token, secret) {
  if (typeof token !== 'string' || !secret || secret.length < 32) {
    return null;
  }

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp <= now) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export const signCustomerToken = (payload, secret) =>
  signAdminToken({ ...payload, role: 'customer' }, secret, 7 * 24 * 60 * 60);
export const verifyCustomerToken = (token, secret) => verifyAdminToken(token, secret);

/**
 * Parses an HTTP Cookie header into a key/value map.
 */
export function parseCookies(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawValue = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

/**
 * Signs a dedicated HMAC-SHA256 unsubscribe token for a specific subscriber.
 */
export function signUnsubscribeToken({ subscriberId, email }, secret) {
  if (!secret || secret.length < 32) {
    throw new Error('Unsubscribe signing secret is not configured.');
  }

  const payload = {
    purpose: 'waitlist_unsubscribe',
    sub: subscriberId,
    email,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verifies a signed unsubscribe token and returns { subscriberId, email } or null.
 */
export function verifyUnsubscribeToken(token, secret) {
  if (typeof token !== 'string' || !secret || secret.length < 32) {
    return null;
  }

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (
      !decoded ||
      decoded.purpose !== 'waitlist_unsubscribe' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string'
    ) {
      return null;
    }
    return { subscriberId: decoded.sub, email: decoded.email };
  } catch {
    return null;
  }
}

/**
 * Verifies a Resend (Svix) webhook signature against raw request payload bytes.
 */
export function verifyResendWebhookSignature({
  rawBody,
  svixId,
  svixTimestamp,
  svixSignature,
  webhookSecret,
}) {
  if (
    !rawBody ||
    !svixId ||
    !svixTimestamp ||
    !svixSignature ||
    typeof webhookSecret !== 'string' ||
    !webhookSecret.startsWith('whsec_')
  ) {
    return false;
  }

  const tsNum = Number(svixTimestamp);
  if (!Number.isFinite(tsNum)) return false;

  // Reject stale webhook timestamps (> 5 minutes skew)
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) {
    return false;
  }

  const secretBytes = Buffer.from(webhookSecret.slice('whsec_'.length), 'base64');
  const payloadString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const signedContent = `${svixId}.${svixTimestamp}.${payloadString}`;
  const expectedSignature = crypto
    .createHmac('sha256', secretBytes)
    .update(signedContent)
    .digest('base64');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const signatures = svixSignature.split(' ').map((entry) => {
    const parts = entry.split(',');
    return parts.length === 2 ? parts[1] : entry;
  });

  return signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, 'utf8');
    return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
  });
}
