import crypto from 'crypto';
import env from '../config/env.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const NORMALIZED_CODE_PATTERN = /^SNTT[A-HJ-NP-Z2-9]{16}$/;

export function assertVoucherCodeSecret() {
  if (!env.VOUCHER_CODE_SECRET || env.VOUCHER_CODE_SECRET.length < 32) {
    const error = new Error('Voucher operations are not configured on this server.');
    error.statusCode = 503;
    throw error;
  }
}

export function normalizeVoucherCode(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase().replace(/[\s-]+/g, '');
  return NORMALIZED_CODE_PATTERN.test(normalized) ? normalized : null;
}

export function hashVoucherCode(normalizedCode) {
  assertVoucherCodeSecret();
  return crypto
    .createHmac('sha256', env.VOUCHER_CODE_SECRET)
    .update(normalizedCode, 'utf8')
    .digest('hex');
}

export function voucherCodeHashesMatch(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function generateVoucherCode() {
  const bytes = crypto.randomBytes(16);
  let body = '';
  for (const byte of bytes) body += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return `SNTT-${body.match(/.{1,4}/g).join('-')}`;
}

export function voucherCodeLastFour(normalizedCode) {
  return normalizedCode.slice(-4);
}
