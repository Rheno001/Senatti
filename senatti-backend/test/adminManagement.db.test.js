import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { eq, inArray } from 'drizzle-orm';
import env from '../src/config/env.js';
import db from '../src/config/database.js';
import app from '../src/app.js';
import {
  adminUsers,
  customerAddresses,
  customers,
  orders,
  payments,
} from '../database/schema/index.js';
import { hashPassword, signAdminToken, signCustomerToken } from '../src/utils/auth.js';

const hasDb = Boolean(env.DATABASE_URL);

describe.skipIf(!hasDb)('Admin management & record-keeping endpoints', () => {
  const runId = crypto.randomBytes(4).toString('hex');
  const adminEmail = `adm-mgmt-${runId}@example.com`;
  const secondAdminEmail = `adm-mgmt-2-${runId}@example.com`;
  const custEmail = `cust-mgmt-${runId}@example.com`;
  const password = 'SafePassword123!';

  let adminId;
  let secondAdminId;
  let adminToken;
  let customerId;
  let customerToken;
  let orderId;

  beforeAll(async () => {
    if (!env.ADMIN_AUTH_SECRET || env.ADMIN_AUTH_SECRET.length < 32) {
      env.ADMIN_AUTH_SECRET = 'test-admin-secret-at-least-32-characters-long';
    }
    if (!env.CUSTOMER_AUTH_SECRET || env.CUSTOMER_AUTH_SECRET.length < 32) {
      env.CUSTOMER_AUTH_SECRET = 'test-customer-secret-at-least-32-characters-long';
    }

    const [admin] = await db
      .insert(adminUsers)
      .values({
        email: adminEmail,
        fullName: 'Lead Admin',
        passwordHash: hashPassword(password),
        role: 'admin',
      })
      .returning();
    adminId = admin.id;
    adminToken = signAdminToken(
      { sub: admin.id, email: admin.email, role: admin.role },
      env.ADMIN_AUTH_SECRET
    );

    const [customer] = await db
      .insert(customers)
      .values({
        firstName: 'Zainab',
        lastName: 'Bello',
        email: custEmail,
        phone: '+2348000001111',
        passwordHash: hashPassword(password),
      })
      .returning();
    customerId = customer.id;
    customerToken = signCustomerToken(
      { sub: customer.id, sv: customer.sessionVersion },
      env.CUSTOMER_AUTH_SECRET
    );

    await db.insert(customerAddresses).values({
      customerId,
      label: 'Office',
      recipientName: 'Zainab Bello',
      phone: '+2348000001111',
      line1: '5 Adeola Odeku',
      city: 'Lagos',
      state: 'Lagos',
      country: 'NG',
      isDefault: true,
    });

    const [order] = await db
      .insert(orders)
      .values({
        orderNumber: `SEN-MGMT-${runId}`,
        customerId,
        status: 'paid',
        currency: 'NGN',
        subtotalMinor: 1000000,
        shippingMinor: 500000,
        voucherDiscountMinor: 0,
        totalMinor: 1500000,
        shippingAddressSnapshot: { city: 'Lagos' },
        idempotencyKey: `mgmt-ord-${runId}`,
        paidAt: new Date(),
      })
      .returning();
    orderId = order.id;

    await db.insert(payments).values({
      customerId,
      orderId,
      providerReference: `sen_mgmt_${runId}`,
      amountMinor: 1500000,
      currency: 'NGN',
      status: 'succeeded',
      paidAt: new Date(),
    });
  });

  afterAll(async () => {
    if (orderId) {
      await db.delete(payments).where(eq(payments.orderId, orderId));
      await db.delete(orders).where(eq(orders.id, orderId));
    }
    if (customerId) {
      await db.delete(customerAddresses).where(eq(customerAddresses.customerId, customerId));
      await db.delete(customers).where(eq(customers.id, customerId));
    }
    const adminIdsToDelete = [adminId, secondAdminId].filter(Boolean);
    if (adminIdsToDelete.length) {
      await db.delete(adminUsers).where(inArray(adminUsers.id, adminIdsToDelete));
    }
  });

  it('returns executive overview KPIs', async () => {
    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.data.revenue.netRevenueMinor).toBeGreaterThanOrEqual(1500000);
    expect(res.body.data.orders.total).toBeGreaterThanOrEqual(1);
    expect(res.body.data.audience.totalCustomers).toBeGreaterThanOrEqual(1);
  });

  it('filters and paginates admin orders, payments, and email logs', async () => {
    const ordersRes = await request(app)
      .get(`/api/v1/admin/orders?search=${encodeURIComponent(`SEN-MGMT-${runId}`)}&status=paid`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(ordersRes.body.data).toHaveLength(1);
    expect(ordersRes.body.data[0].customerEmail).toBe(custEmail);
    expect(ordersRes.body.pagination.total).toBe(1);

    const detailRes = await request(app)
      .get(`/api/v1/admin/orders/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(detailRes.body.data.customer.email).toBe(custEmail);
    expect(detailRes.body.data.payment.providerReference).toBe(`sen_mgmt_${runId}`);

    const payRes = await request(app)
      .get(`/api/v1/admin/payments?search=${encodeURIComponent(`sen_mgmt_${runId}`)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(payRes.body.data).toHaveLength(1);
    expect(payRes.body.data[0].orderNumber).toBe(`SEN-MGMT-${runId}`);

    const logsRes = await request(app)
      .get('/api/v1/admin/email-logs?limit=5')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(logsRes.body.data)).toBe(true);
  });

  it('lists customers, inspects detail, and revokes session on suspension', async () => {
    const listRes = await request(app)
      .get(`/api/v1/admin/customers?search=${encodeURIComponent(custEmail)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].orderCount).toBe(1);
    expect(listRes.body.data[0].totalSpentMinor).toBe(1500000);

    const detailRes = await request(app)
      .get(`/api/v1/admin/customers/${customerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(detailRes.body.data.addresses).toHaveLength(1);
    expect(detailRes.body.data.orders).toHaveLength(1);

    // Suspend customer
    await request(app)
      .patch(`/api/v1/admin/customers/${customerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    // Existing customer token must now be rejected
    await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(401);
  });

  it('manages admin users and prevents self-deactivation', async () => {
    const createRes = await request(app)
      .post('/api/v1/admin/admins')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: secondAdminEmail,
        fullName: 'Operations Admin',
        password,
      })
      .expect(201);
    secondAdminId = createRes.body.data.admin.id;

    const listRes = await request(app)
      .get('/api/v1/admin/admins')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(listRes.body.data.some((a) => a.id === secondAdminId)).toBe(true);

    // Cannot deactivate self
    await request(app)
      .patch(`/api/v1/admin/admins/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(409);

    // Can deactivate another admin
    const patchRes = await request(app)
      .patch(`/api/v1/admin/admins/${secondAdminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);
    expect(patchRes.body.data.admin.isActive).toBe(false);
  });
});
