import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { eq, inArray } from 'drizzle-orm';
import env from '../src/config/env.js';
import db, { pool } from '../src/config/database.js';
import app from '../src/app.js';
import {
  adminUsers,
  cartItems,
  carts,
  customerAddresses,
  customers,
  orderItems,
  orders,
  payments,
  productVariants,
  products,
  voucherLedgerEntries,
  vouchers,
} from '../database/schema/index.js';
import { hashPassword, signAdminToken } from '../src/utils/auth.js';
import { issueVoucher } from '../src/services/voucher.service.js';
import { cleanupExpiredCarts } from '../src/controllers/cart.controller.js';

const hasDb = Boolean(env.DATABASE_URL);

describe.skipIf(!hasDb)('PostgreSQL commerce, voucher checkout, and webhook integration', () => {
  const testRunId = crypto.randomBytes(4).toString('hex');
  const testEmail = `itest-${testRunId}@example.com`;
  const testAdminEmail = `itest-admin-${testRunId}@example.com`;
  const testPassword = 'SafePassword123!';

  let adminId;
  let adminToken;
  let customerId;
  let customerCookie;
  let addressId;
  let productId;
  let variantId;
  let createdOrderIds = [];
  let createdVoucherIds = [];

  beforeAll(async () => {
    env.SHOP_ENABLED = true;

    // Ensure test secrets exist in-process without mutating .env
    if (!env.ADMIN_AUTH_SECRET || env.ADMIN_AUTH_SECRET.length < 32) {
      env.ADMIN_AUTH_SECRET = 'test-admin-secret-at-least-32-characters-long';
    }
    if (!env.CUSTOMER_AUTH_SECRET || env.CUSTOMER_AUTH_SECRET.length < 32) {
      env.CUSTOMER_AUTH_SECRET = 'test-customer-secret-at-least-32-characters-long';
    }
    if (!env.VOUCHER_CODE_SECRET || env.VOUCHER_CODE_SECRET.length < 32) {
      env.VOUCHER_CODE_SECRET = 'test-voucher-secret-at-least-32-characters-long';
    }
    if (!env.PAYSTACK_SECRET_KEY) {
      env.PAYSTACK_SECRET_KEY = 'sk_test_integration_secret_key';
    }

    const [admin] = await db
      .insert(adminUsers)
      .values({
        email: testAdminEmail,
        fullName: 'Integration Admin',
        passwordHash: hashPassword(testPassword),
        role: 'admin',
      })
      .returning();
    adminId = admin.id;
    adminToken = signAdminToken(
      { sub: admin.id, email: admin.email, role: admin.role },
      env.ADMIN_AUTH_SECRET
    );

    const [product] = await db
      .insert(products)
      .values({
        slug: `itest-conviction-${testRunId}`,
        name: 'Conviction Test',
        collectionName: 'Collection 001',
        priceMinor: 1000000, // ₦10,000
        currency: 'NGN',
        isActive: true,
      })
      .returning();
    productId = product.id;

    const [variant] = await db
      .insert(productVariants)
      .values({
        productId: product.id,
        sku: `ITEST-CONV-M-${testRunId}`,
        size: 'M',
        stockQty: 5,
        reservedQty: 0,
        isActive: true,
      })
      .returning();
    variantId = variant.id;
  });

  afterAll(async () => {
    try {
      if (createdOrderIds.length) {
        await db.delete(voucherLedgerEntries).where(inArray(voucherLedgerEntries.orderId, createdOrderIds));
        await db.delete(payments).where(inArray(payments.orderId, createdOrderIds));
        await db.delete(orderItems).where(inArray(orderItems.orderId, createdOrderIds));
        await db.delete(orders).where(inArray(orders.id, createdOrderIds));
      }
      if (createdVoucherIds.length) {
        await db.delete(voucherLedgerEntries).where(inArray(voucherLedgerEntries.voucherId, createdVoucherIds));
        await db.delete(vouchers).where(inArray(vouchers.id, createdVoucherIds));
      }
      if (customerId) {
        const custCarts = await db.select({ id: carts.id }).from(carts).where(eq(carts.customerId, customerId));
        if (custCarts.length) {
          await db.delete(cartItems).where(inArray(cartItems.cartId, custCarts.map((c) => c.id)));
          await db.delete(carts).where(inArray(carts.id, custCarts.map((c) => c.id)));
        }
        await db.delete(customerAddresses).where(eq(customerAddresses.customerId, customerId));
        await db.delete(customers).where(eq(customers.id, customerId));
      }
      if (variantId) {
        const orphanCartItems = await db
          .select({ cartId: cartItems.cartId })
          .from(cartItems)
          .where(eq(cartItems.variantId, variantId));
        await db.delete(cartItems).where(eq(cartItems.variantId, variantId));
        if (orphanCartItems.length) {
          await db
            .delete(carts)
            .where(inArray(carts.id, orphanCartItems.map((c) => c.cartId)));
        }
        await db.delete(productVariants).where(eq(productVariants.id, variantId));
      }
      if (productId) {
        await db.delete(products).where(eq(products.id, productId));
      }
      if (adminId) {
        await db.delete(adminUsers).where(eq(adminUsers.id, adminId));
      }
    } finally {
      await pool.end();
    }
  });

  it('registers customer, adds address, merges guest + customer carts respecting stock limits', async () => {
    // 1. Guest adds 3 units to guest cart
    const guestAdd = await request(app)
      .post('/api/v1/cart/items')
      .send({ variantId, quantity: 3 })
      .expect(201);
    const guestToken = guestAdd.body.data.cartToken;
    expect(guestToken).toBeTruthy();

    // 2. Register customer
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Ada',
        lastName: 'Obi',
        email: testEmail,
        password: testPassword,
      })
      .expect(201);
    customerId = reg.body.data.customer.id;
    customerCookie = reg.headers['set-cookie'];

    // 3. Add shipping address in Abuja (shipping = 350,000 kobo)
    const addrRes = await request(app)
      .post('/api/v1/customers/me/addresses')
      .set('Cookie', customerCookie)
      .send({
        label: 'Home',
        recipientName: 'Ada Obi',
        phone: '+2348000000000',
        line1: '10 Maitama Ave',
        city: 'Abuja',
        state: 'FCT Abuja',
        country: 'NG',
        isDefault: true,
      })
      .expect(201);
    addressId = addrRes.body.data.address.id;

    // 4. Customer adds 4 units to their own cart
    await request(app)
      .post('/api/v1/cart/items')
      .set('Cookie', customerCookie)
      .send({ variantId, quantity: 4 })
      .expect(201);

    // 5. Merge guest cart (3) + customer cart (4) -> clamped to available stock (5)
    const mergeRes = await request(app)
      .post('/api/v1/cart/merge')
      .set('Cookie', customerCookie)
      .set('x-cart-token', guestToken)
      .expect(200);
    expect(mergeRes.body.data.cart.items[0].quantity).toBe(5);
  });

  it('quotes and completes a zero-total voucher checkout without calling Paystack', async () => {
    // Reset cart to 1 unit (1,000,000 kobo) + Abuja shipping (350,000 kobo) = 1,350,000 kobo
    await request(app)
      .post('/api/v1/cart/items')
      .set('Cookie', customerCookie)
      .send({ variantId, quantity: 1 })
      .expect(201);

    const issued = await issueVoucher({
      adminId,
      amountMinor: 2000000, // ₦20,000
      currency: 'NGN',
      recipientEmail: testEmail,
      idempotencyKey: `itest-v1-${testRunId}`,
    });
    createdVoucherIds.push(issued.voucher.id);

    const quoteRes = await request(app)
      .post('/api/v1/checkout/quote')
      .set('Cookie', customerCookie)
      .send({ addressId, voucherCode: issued.code })
      .expect(200);

    expect(quoteRes.body.data.quote.subtotalMinor).toBe(1000000);
    expect(quoteRes.body.data.quote.shippingMinor).toBe(350000);
    expect(quoteRes.body.data.quote.voucherDiscountMinor).toBe(1350000);
    expect(quoteRes.body.data.quote.totalMinor).toBe(0);
    expect(quoteRes.body.data.quote.requiresPayment).toBe(false);

    const checkoutRes = await request(app)
      .post('/api/v1/checkout')
      .set('Cookie', customerCookie)
      .send({
        idempotencyKey: `itest-zero-${testRunId}`,
        addressId,
        voucherCode: issued.code,
      })
      .expect(201);

    const order = checkoutRes.body.data.order;
    createdOrderIds.push(order.id);
    expect(order.status).toBe('paid');
    expect(order.totalMinor).toBe(0);
    expect(order.voucherDiscountMinor).toBe(1350000);
    expect(order.voucherId).toBe(issued.voucher.id);
    expect(checkoutRes.body.data.payment).toBeNull();

    // Verify stock finalized from 5 -> 4, reservedQty = 0
    const [variantAfter] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    expect(variantAfter.stockQty).toBe(4);
    expect(variantAfter.reservedQty).toBe(0);

    // Verify voucher remaining balance is 2,000,000 - 1,350,000 = 650,000
    const [voucherAfter] = await db.select().from(vouchers).where(eq(vouchers.id, issued.voucher.id));
    expect(voucherAfter.remainingAmountMinor).toBe(650000);
  });

  it('processes Paystack charge.failed, charge.success, refund.processed, and replays idempotently', async () => {
    // Create a pending order + payment directly to test webhook handlers without external Paystack network
    const [order] = await db
      .insert(orders)
      .values({
        orderNumber: `SEN-ITEST-${testRunId}`,
        customerId,
        status: 'pending_payment',
        currency: 'NGN',
        subtotalMinor: 1000000,
        shippingMinor: 350000,
        voucherDiscountMinor: 0,
        totalMinor: 1350000,
        shippingAddressSnapshot: { city: 'Abuja' },
        idempotencyKey: `itest-wh-${testRunId}`,
      })
      .returning();
    createdOrderIds.push(order.id);

    await db.insert(orderItems).values({
      orderId: order.id,
      productId,
      variantId,
      productNameSnapshot: 'Conviction Test',
      skuSnapshot: `ITEST-CONV-M-${testRunId}`,
      sizeSnapshot: 'M',
      quantity: 1,
      unitPriceMinor: 1000000,
      lineTotalMinor: 1000000,
    });
    await db
      .update(productVariants)
      .set({ reservedQty: 1 })
      .where(eq(productVariants.id, variantId));

    const ref = `sen_itest_${testRunId}`;
    await db.insert(payments).values({
      customerId,
      orderId: order.id,
      providerReference: ref,
      amountMinor: 1350000,
      currency: 'NGN',
      status: 'pending',
    });

    const signRaw = (raw) =>
      crypto
        .createHmac('sha512', env.PAYSTACK_SECRET_KEY)
        .update(raw)
        .digest('hex');

    // 1. charge.success
    const successRaw = JSON.stringify({
      event: 'charge.success',
      data: { reference: ref, amount: 1350000 },
    });
    await request(app)
      .post('/api/v1/webhooks/paystack')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', signRaw(successRaw))
      .send(successRaw)
      .expect(200);

    // Replay charge.success should be idempotent (stock deducted once: 4 -> 3)
    await request(app)
      .post('/api/v1/webhooks/paystack')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', signRaw(successRaw))
      .send(successRaw)
      .expect(200);

    const [variantAfterPay] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    expect(variantAfterPay.stockQty).toBe(3);
    expect(variantAfterPay.reservedQty).toBe(0);

    // 2. Enforce order state transition rules via admin endpoint
    await request(app)
      .patch(`/api/v1/admin/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'delivered' })
      .expect(409);

    await request(app)
      .patch(`/api/v1/admin/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'processing' })
      .expect(200);

    // 3. refund.processed webhook
    const refundRaw = JSON.stringify({
      event: 'refund.processed',
      data: { transaction_reference: ref },
    });
    await request(app)
      .post('/api/v1/webhooks/paystack')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', signRaw(refundRaw))
      .send(refundRaw)
      .expect(200);

    const [orderAfterRefund] = await db.select().from(orders).where(eq(orders.id, order.id));
    expect(orderAfterRefund.status).toBe('refunded');
  });

  it('releases reserved stock on charge.failed webhook and cleans up expired carts', async () => {
    const [order] = await db
      .insert(orders)
      .values({
        orderNumber: `SEN-FAIL-${testRunId}`,
        customerId,
        status: 'pending_payment',
        currency: 'NGN',
        subtotalMinor: 1000000,
        shippingMinor: 0,
        voucherDiscountMinor: 0,
        totalMinor: 1000000,
        shippingAddressSnapshot: { city: 'Abuja' },
        idempotencyKey: `itest-fail-${testRunId}`,
      })
      .returning();
    createdOrderIds.push(order.id);

    await db.insert(orderItems).values({
      orderId: order.id,
      productId,
      variantId,
      productNameSnapshot: 'Conviction Test',
      skuSnapshot: `ITEST-CONV-M-${testRunId}`,
      sizeSnapshot: 'M',
      quantity: 1,
      unitPriceMinor: 1000000,
      lineTotalMinor: 1000000,
    });
    await db
      .update(productVariants)
      .set({ reservedQty: 1 })
      .where(eq(productVariants.id, variantId));

    const ref = `sen_fail_${testRunId}`;
    await db.insert(payments).values({
      customerId,
      orderId: order.id,
      providerReference: ref,
      amountMinor: 1000000,
      currency: 'NGN',
      status: 'pending',
    });

    const failRaw = JSON.stringify({ event: 'charge.failed', data: { reference: ref } });
    const sig = crypto
      .createHmac('sha512', env.PAYSTACK_SECRET_KEY)
      .update(failRaw)
      .digest('hex');

    await request(app)
      .post('/api/v1/webhooks/paystack')
      .set('Content-Type', 'application/json')
      .set('x-paystack-signature', sig)
      .send(failRaw)
      .expect(200);

    const [variantAfterFail] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    expect(variantAfterFail.reservedQty).toBe(0);

    const [orderAfterFail] = await db.select().from(orders).where(eq(orders.id, order.id));
    expect(orderAfterFail.status).toBe('cancelled');

    // Expired cart cleanup
    const [expiredCart] = await db
      .insert(carts)
      .values({
        customerId,
        status: 'active',
        expiresAt: new Date(Date.now() - 60_000),
      })
      .returning();
    const cleaned = await cleanupExpiredCarts();
    expect(cleaned).toBeGreaterThanOrEqual(1);
    const [checkedCart] = await db.select().from(carts).where(eq(carts.id, expiredCart.id));
    expect(checkedCart.status).toBe('abandoned');
  });
});
