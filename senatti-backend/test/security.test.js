import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import { hashPassword, verifyPassword } from '../src/utils/auth.js';
import { normalizeVoucherCode } from '../src/utils/voucherCode.js';
import { verifyPaystackSignature } from '../src/utils/paystack.js';

describe('security primitives', () => {
  it('verifies scrypt password hashes without accepting a wrong password', () => {
    const hash = hashPassword('a-safe-password-123');
    expect(verifyPassword('a-safe-password-123', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('normalizes valid voucher codes and rejects invalid shapes', () => {
    expect(normalizeVoucherCode('sntt-abcd-efgh-jklm-npqr')).toBe('SNTTABCDEFGHJKLMNPQR');
    expect(normalizeVoucherCode('not-a-code')).toBeNull();
  });

  it('verifies Paystack HMAC-SHA512 signatures', () => {
    const rawBody = Buffer.from('{"event":"charge.success"}');
    const secret = 'sk_test_secret';
    const signature = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
    expect(verifyPaystackSignature({ rawBody, signature, secret })).toBe(true);
    expect(verifyPaystackSignature({ rawBody, signature: 'bad', secret })).toBe(false);
  });
});
