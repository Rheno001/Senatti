import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { calculateShippingMinor } from '../src/utils/shipping.js';
import { computeMergedQuantity } from '../src/controllers/cart.controller.js';
import { ALLOWED_ORDER_TRANSITIONS } from '../src/controllers/orders.controller.js';
import { createRateLimiter } from '../src/utils/rateLimiter.js';
import {
  buildCustomerPasswordResetContent,
  buildCustomerWelcomeContent,
  buildOrderTransactionalContent,
} from '../src/services/email.service.js';

describe('shipping rules', () => {
  it('returns 0 when no address is provided or subtotal meets free shipping threshold', () => {
    expect(calculateShippingMinor({ subtotalMinor: 18500000, address: null })).toBe(0);
    expect(
      calculateShippingMinor({
        subtotalMinor: 50000000,
        address: { country: 'NG', state: 'Lagos' },
      })
    ).toBe(0);
  });

  it('calculates Abuja, Lagos, other Nigerian states, and international rates', () => {
    expect(
      calculateShippingMinor({
        subtotalMinor: 10000000,
        address: { country: 'NG', state: 'FCT Abuja' },
      })
    ).toBe(350000);
    expect(
      calculateShippingMinor({
        subtotalMinor: 10000000,
        address: { country: 'NG', state: 'Lagos' },
      })
    ).toBe(500000);
    expect(
      calculateShippingMinor({
        subtotalMinor: 10000000,
        address: { country: 'NG', state: 'Rivers' },
      })
    ).toBe(750000);
    expect(
      calculateShippingMinor({
        subtotalMinor: 10000000,
        address: { country: 'GB', state: 'London' },
      })
    ).toBe(3500000);
  });
});

describe('cart merge quantity clamping', () => {
  it('sums duplicate variant quantities and clamps to available stock and max per item', () => {
    expect(
      computeMergedQuantity({ existingQty: 2, guestQty: 3, availableStock: 10 })
    ).toBe(5);
    expect(
      computeMergedQuantity({ existingQty: 4, guestQty: 5, availableStock: 6 })
    ).toBe(6);
    expect(
      computeMergedQuantity({ existingQty: 15, guestQty: 10, availableStock: 50 })
    ).toBe(20);
    expect(
      computeMergedQuantity({ existingQty: 2, guestQty: 1, availableStock: 0 })
    ).toBe(0);
  });
});

describe('order state transitions', () => {
  it('allows valid fulfillment progressions and excludes invalid states', () => {
    expect(ALLOWED_ORDER_TRANSITIONS.paid).toContain('processing');
    expect(ALLOWED_ORDER_TRANSITIONS.paid).toContain('shipped');
    expect(ALLOWED_ORDER_TRANSITIONS.processing).toEqual(['shipped']);
    expect(ALLOWED_ORDER_TRANSITIONS.shipped).toEqual(['delivered']);
    expect(ALLOWED_ORDER_TRANSITIONS.pending_payment).toBeUndefined();
    expect(ALLOWED_ORDER_TRANSITIONS.cancelled).toBeUndefined();
  });
});

describe('rate limiter middleware', () => {
  it('blocks requests past maxAttempts with 429 and Retry-After', async () => {
    const app = express();
    const limiter = createRateLimiter({ maxAttempts: 2, windowMs: 60000, message: 'Slow down' });
    app.post('/limited', limiter, (_req, res) => res.json({ ok: true }));

    await request(app).post('/limited').expect(200);
    await request(app).post('/limited').expect(200);
    const blocked = await request(app).post('/limited').expect(429);
    expect(blocked.headers['retry-after']).toBeDefined();
    expect(blocked.body.message).toBe('Slow down');
  });
});

describe('transactional email builders', () => {
  it('builds welcome, password reset, and order lifecycle email content', () => {
    const welcome = buildCustomerWelcomeContent({ firstName: 'Amara' });
    expect(welcome.subject).toContain('Senatti');
    expect(welcome.html).toContain('Amara');

    const reset = buildCustomerPasswordResetContent({
      firstName: 'Amara',
      resetUrl: 'https://senatti.co/reset-password?token=abc123',
    });
    expect(reset.html).toContain('https://senatti.co/reset-password?token=abc123');
    expect(reset.text).toContain('https://senatti.co/reset-password?token=abc123');

    const order = { orderNumber: 'SEN-2026-TEST', currency: 'NGN', totalMinor: 18500000 };
    const items = [
      { productNameSnapshot: 'Conviction', sizeSnapshot: 'M', quantity: 1, lineTotalMinor: 18500000 },
    ];
    for (const type of ['confirmation', 'receipt', 'shipped', 'delivered', 'refunded']) {
      const built = buildOrderTransactionalContent({ type, firstName: 'Amara', order, items });
      expect(built.subject).toContain('SEN-2026-TEST');
      expect(built.html).toContain('SEN-2026-TEST');
    }
  });
});
