import { afterEach, describe, expect, it } from 'vitest';
import env from '../src/config/env.js';
import requireShopEnabled from '../src/middleware/requireShopEnabled.js';
import { signAdminToken, signCustomerToken, verifyAdminToken, verifyCustomerToken } from '../src/utils/auth.js';

const originalEnabled = env.SHOP_ENABLED;

afterEach(() => {
  env.SHOP_ENABLED = originalEnabled;
});

describe('shop launch guard', () => {
  it('blocks shop APIs by default when disabled', () => {
    env.SHOP_ENABLED = false;
    const response = {
      statusCode: null,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    let nextCalled = false;

    requireShopEnabled({}, response, () => { nextCalled = true; });

    expect(response.statusCode).toBe(404);
    expect(response.body.message).toMatch(/not available/i);
    expect(nextCalled).toBe(false);
  });

  it('allows shop APIs when enabled', () => {
    env.SHOP_ENABLED = true;
    let nextCalled = false;

    requireShopEnabled({}, {}, () => { nextCalled = true; });

    expect(nextCalled).toBe(true);
  });
});

describe('separate admin and customer token roles', () => {
  const secret = 'same-secret-used-only-to-prove-role-isolation-123';

  it('marks customer tokens as customer-only', () => {
    const token = signCustomerToken({ sub: 'customer-id', sv: 0 }, secret);
    expect(verifyCustomerToken(token, secret)?.role).toBe('customer');
    expect(verifyAdminToken(token, secret)?.role).not.toBe('admin');
  });

  it('marks admin tokens as admin-only', () => {
    const token = signAdminToken({ sub: 'admin-id', role: 'admin' }, secret);
    expect(verifyAdminToken(token, secret)?.role).toBe('admin');
    expect(verifyCustomerToken(token, secret)?.role).not.toBe('customer');
  });
});
