import { and, count, desc, eq, ilike, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import db from '../config/database.js';
import {
  adminUsers,
  customerAddresses,
  customers,
  emailCampaigns,
  emailLogs,
  orders,
  payments,
  productVariants,
  products,
  vouchers,
  waitlistSubscribers,
} from '../../database/schema/index.js';
import { hashPassword } from '../utils/auth.js';
import { normalizeEmail } from '../utils/emailValidator.js';

function parsePagination(query, defaultLimit = 20) {
  const page = Math.max(1, parseInt(String(query?.page || '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(query?.limit || String(defaultLimit)), 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

function buildPaginationMeta({ page, limit, total }) {
  const totalCount = Number(total) || 0;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);
  return {
    page,
    limit,
    total: totalCount,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

/**
 * GET /api/v1/admin/overview
 * Returns executive KPIs, order status breakdown, low-stock alerts, and recent activity.
 */
export async function getAdminOverview(_req, res, next) {
  try {
    const [
      orderStatusRows,
      revenueRows,
      recentOrderRows,
      productCountRow,
      variantAggRow,
      lowStockRows,
      voucherAggRow,
      customerCountRow,
      waitlistTotalRow,
      waitlistEligibleRow,
      campaignCountRow,
    ] = await Promise.all([
      db.select({ status: orders.status, count: count() }).from(orders).groupBy(orders.status),
      db
        .select({
          grossPaidMinor: sql`COALESCE(SUM(CASE WHEN ${orders.status} IN ('paid','processing','shipped','delivered') THEN ${orders.totalMinor} ELSE 0 END), 0)`,
          refundedMinor: sql`COALESCE(SUM(CASE WHEN ${orders.status} = 'refunded' THEN ${orders.totalMinor} ELSE 0 END), 0)`,
          voucherRedeemedMinor: sql`COALESCE(SUM(CASE WHEN ${orders.status} IN ('paid','processing','shipped','delivered') THEN ${orders.voucherDiscountMinor} ELSE 0 END), 0)`,
        })
        .from(orders),
      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          status: orders.status,
          totalMinor: orders.totalMinor,
          currency: orders.currency,
          createdAt: orders.createdAt,
          customerEmail: customers.email,
          customerFirstName: customers.firstName,
          customerLastName: customers.lastName,
        })
        .from(orders)
        .leftJoin(customers, eq(orders.customerId, customers.id))
        .orderBy(desc(orders.createdAt))
        .limit(6),
      db.select({ total: count() }).from(products).where(eq(products.isActive, true)),
      db
        .select({
          totalVariants: count(),
          availableUnits: sql`COALESCE(SUM(${productVariants.stockQty} - ${productVariants.reservedQty}), 0)`,
          reservedUnits: sql`COALESCE(SUM(${productVariants.reservedQty}), 0)`,
        })
        .from(productVariants)
        .where(eq(productVariants.isActive, true)),
      db
        .select({
          variantId: productVariants.id,
          sku: productVariants.sku,
          size: productVariants.size,
          stockQty: productVariants.stockQty,
          reservedQty: productVariants.reservedQty,
          productId: products.id,
          productName: products.name,
          slug: products.slug,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(
          and(
            eq(productVariants.isActive, true),
            eq(products.isActive, true),
            lte(sql`${productVariants.stockQty} - ${productVariants.reservedQty}`, 3)
          )
        )
        .orderBy(sql`${productVariants.stockQty} - ${productVariants.reservedQty} ASC`)
        .limit(10),
      db
        .select({
          activeCount: count(),
          remainingLiabilityMinor: sql`COALESCE(SUM(${vouchers.remainingAmountMinor}), 0)`,
        })
        .from(vouchers)
        .where(eq(vouchers.status, 'active')),
      db.select({ total: count() }).from(customers),
      db.select({ total: count() }).from(waitlistSubscribers),
      db
        .select({ total: count() })
        .from(waitlistSubscribers)
        .where(and(ne(waitlistSubscribers.status, 'unsubscribed'), isNull(waitlistSubscribers.bouncedAt))),
      db.select({ total: count() }).from(emailCampaigns),
    ]);

    const ordersByStatus = {
      pending_payment: 0,
      paid: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      refunded: 0,
    };
    let totalOrders = 0;
    for (const row of orderStatusRows) {
      const c = Number(row.count) || 0;
      ordersByStatus[row.status] = c;
      totalOrders += c;
    }

    const grossPaidMinor = Number(revenueRows[0]?.grossPaidMinor || 0);
    const refundedMinor = Number(revenueRows[0]?.refundedMinor || 0);
    const voucherRedeemedMinor = Number(revenueRows[0]?.voucherRedeemedMinor || 0);

    return res.json({
      status: 'success',
      data: {
        revenue: {
          currency: 'NGN',
          grossPaidMinor,
          refundedMinor,
          netRevenueMinor: grossPaidMinor,
          voucherRedeemedMinor,
        },
        orders: {
          total: totalOrders,
          byStatus: ordersByStatus,
          pendingFulfillment: (ordersByStatus.paid || 0) + (ordersByStatus.processing || 0),
          recent: recentOrderRows,
        },
        inventory: {
          activeProducts: Number(productCountRow[0]?.total || 0),
          activeVariants: Number(variantAggRow[0]?.totalVariants || 0),
          availableUnits: Number(variantAggRow[0]?.availableUnits || 0),
          reservedUnits: Number(variantAggRow[0]?.reservedUnits || 0),
          lowStockAlerts: lowStockRows.map((row) => ({
            ...row,
            availableQty: Math.max(0, row.stockQty - row.reservedQty),
          })),
        },
        vouchers: {
          activeCount: Number(voucherAggRow[0]?.activeCount || 0),
          remainingLiabilityMinor: Number(voucherAggRow[0]?.remainingLiabilityMinor || 0),
        },
        audience: {
          totalCustomers: Number(customerCountRow[0]?.total || 0),
          totalWaitlist: Number(waitlistTotalRow[0]?.total || 0),
          eligibleWaitlist: Number(waitlistEligibleRow[0]?.total || 0),
          totalCampaigns: Number(campaignCountRow[0]?.total || 0),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/admin/payments
 */
export async function listAdminPayments(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = typeof req.query.status === 'string' && req.query.status.trim() ? req.query.status.trim() : '';
    const search = typeof req.query.search === 'string' && req.query.search.trim() ? req.query.search.trim() : '';

    const filters = [];
    if (status) filters.push(eq(payments.status, status));
    if (search) {
      const pattern = `%${search}%`;
      filters.push(
        or(
          ilike(payments.providerReference, pattern),
          ilike(orders.orderNumber, pattern),
          ilike(customers.email, pattern)
        )
      );
    }
    const where = filters.length ? and(...filters) : undefined;

    const totalQuery = db
      .select({ total: count() })
      .from(payments)
      .leftJoin(orders, eq(payments.orderId, orders.id))
      .leftJoin(customers, eq(payments.customerId, customers.id));

    const rowsQuery = db
      .select({
        id: payments.id,
        provider: payments.provider,
        providerReference: payments.providerReference,
        amountMinor: payments.amountMinor,
        currency: payments.currency,
        status: payments.status,
        paidAt: payments.paidAt,
        createdAt: payments.createdAt,
        orderId: payments.orderId,
        orderNumber: orders.orderNumber,
        orderStatus: orders.status,
        customerId: payments.customerId,
        customerEmail: customers.email,
        customerFirstName: customers.firstName,
        customerLastName: customers.lastName,
      })
      .from(payments)
      .leftJoin(orders, eq(payments.orderId, orders.id))
      .leftJoin(customers, eq(payments.customerId, customers.id))
      .orderBy(desc(payments.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total }] = where ? await totalQuery.where(where) : await totalQuery;
    const rows = where ? await rowsQuery.where(where) : await rowsQuery;

    return res.json({
      status: 'success',
      data: rows,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/admin/customers
 */
export async function listAdminCustomers(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = typeof req.query.search === 'string' && req.query.search.trim() ? req.query.search.trim() : '';
    const activeFilter = req.query.isActive;

    const filters = [];
    if (activeFilter === 'true') filters.push(eq(customers.isActive, true));
    if (activeFilter === 'false') filters.push(eq(customers.isActive, false));
    if (search) {
      const pattern = `%${search}%`;
      filters.push(
        or(
          ilike(customers.email, pattern),
          ilike(customers.firstName, pattern),
          ilike(customers.lastName, pattern),
          ilike(customers.phone, pattern)
        )
      );
    }
    const where = filters.length ? and(...filters) : undefined;

    const totalQuery = db.select({ total: count() }).from(customers);
    const rowsQuery = db
      .select({
        id: customers.id,
        firstName: customers.firstName,
        lastName: customers.lastName,
        email: customers.email,
        phone: customers.phone,
        isActive: customers.isActive,
        lastLoginAt: customers.lastLoginAt,
        createdAt: customers.createdAt,
        orderCount: sql`COUNT(${orders.id})::int`,
        totalSpentMinor: sql`COALESCE(SUM(CASE WHEN ${orders.status} IN ('paid','processing','shipped','delivered') THEN ${orders.totalMinor} ELSE 0 END), 0)::int`,
      })
      .from(customers)
      .leftJoin(orders, eq(orders.customerId, customers.id))
      .groupBy(customers.id)
      .orderBy(desc(customers.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total }] = where ? await totalQuery.where(where) : await totalQuery;
    const rows = where ? await rowsQuery.where(where) : await rowsQuery;

    return res.json({
      status: 'success',
      data: rows,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/admin/customers/:id
 */
export async function getAdminCustomerDetail(req, res, next) {
  try {
    const [customer] = await db
      .select({
        id: customers.id,
        firstName: customers.firstName,
        lastName: customers.lastName,
        email: customers.email,
        phone: customers.phone,
        isActive: customers.isActive,
        emailVerifiedAt: customers.emailVerifiedAt,
        lastLoginAt: customers.lastLoginAt,
        createdAt: customers.createdAt,
        updatedAt: customers.updatedAt,
      })
      .from(customers)
      .where(eq(customers.id, req.params.id))
      .limit(1);

    if (!customer) {
      return res.status(404).json({ status: 'error', message: 'Customer not found.' });
    }

    const [addresses, customerOrders] = await Promise.all([
      db.select().from(customerAddresses).where(eq(customerAddresses.customerId, customer.id)),
      db
        .select()
        .from(orders)
        .where(eq(orders.customerId, customer.id))
        .orderBy(desc(orders.createdAt)),
    ]);

    return res.json({
      status: 'success',
      data: {
        customer,
        addresses,
        orders: customerOrders,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/admin/customers/:id/status
 */
export async function updateAdminCustomerStatus(req, res, next) {
  try {
    const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'isActive (boolean) is required.' });
    }

    const [updated] = await db
      .update(customers)
      .set({
        isActive: parsed.data.isActive,
        ...(parsed.data.isActive ? {} : { sessionVersion: sql`session_version + 1` }),
      })
      .where(eq(customers.id, req.params.id))
      .returning({
        id: customers.id,
        firstName: customers.firstName,
        lastName: customers.lastName,
        email: customers.email,
        phone: customers.phone,
        isActive: customers.isActive,
        lastLoginAt: customers.lastLoginAt,
        createdAt: customers.createdAt,
      });

    if (!updated) {
      return res.status(404).json({ status: 'error', message: 'Customer not found.' });
    }

    return res.json({ status: 'success', data: { customer: updated } });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/admin/email-logs
 */
export async function listAdminEmailLogs(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query, 25);
    const status = typeof req.query.status === 'string' && req.query.status.trim() ? req.query.status.trim() : '';
    const emailType = typeof req.query.emailType === 'string' && req.query.emailType.trim() ? req.query.emailType.trim() : '';
    const search = typeof req.query.search === 'string' && req.query.search.trim() ? req.query.search.trim() : '';

    const filters = [];
    if (status) filters.push(eq(emailLogs.status, status));
    if (emailType) filters.push(eq(emailLogs.emailType, emailType));
    if (search) filters.push(ilike(emailLogs.recipient, `%${search}%`));
    const where = filters.length ? and(...filters) : undefined;

    const totalQuery = db.select({ total: count() }).from(emailLogs);
    const rowsQuery = db
      .select()
      .from(emailLogs)
      .orderBy(desc(emailLogs.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total }] = where ? await totalQuery.where(where) : await totalQuery;
    const rows = where ? await rowsQuery.where(where) : await rowsQuery;

    return res.json({
      status: 'success',
      data: rows,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/admin/admins
 */
export async function listAdminUsers(_req, res, next) {
  try {
    const rows = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        fullName: adminUsers.fullName,
        role: adminUsers.role,
        isActive: adminUsers.isActive,
        lastLoginAt: adminUsers.lastLoginAt,
        createdAt: adminUsers.createdAt,
      })
      .from(adminUsers)
      .orderBy(desc(adminUsers.createdAt));

    return res.json({ status: 'success', data: rows });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/admin/admins
 */
export async function createAdminUser(req, res, next) {
  try {
    const schema = z.object({
      email: z.string().trim().email(),
      fullName: z.string().trim().min(1).max(120),
      password: z.string().min(12).max(200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid admin user data.',
        errors: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      });
    }

    const email = normalizeEmail(parsed.data.email);
    try {
      const [created] = await db
        .insert(adminUsers)
        .values({
          email,
          fullName: parsed.data.fullName,
          passwordHash: hashPassword(parsed.data.password),
          role: 'admin',
          isActive: true,
        })
        .returning({
          id: adminUsers.id,
          email: adminUsers.email,
          fullName: adminUsers.fullName,
          role: adminUsers.role,
          isActive: adminUsers.isActive,
          lastLoginAt: adminUsers.lastLoginAt,
          createdAt: adminUsers.createdAt,
        });
      return res.status(201).json({ status: 'success', data: { admin: created } });
    } catch (err) {
      if (err?.code === '23505') {
        return res.status(409).json({ status: 'error', message: 'An admin with this email already exists.' });
      }
      throw err;
    }
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/v1/admin/admins/:id
 */
export async function updateAdminUserStatus(req, res, next) {
  try {
    const parsed = z
      .object({
        isActive: z.boolean().optional(),
        fullName: z.string().trim().min(1).max(120).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success || (parsed.data.isActive === undefined && parsed.data.fullName === undefined)) {
      return res.status(400).json({ status: 'error', message: 'Provide isActive or fullName to update.' });
    }

    if (req.params.id === req.admin.id && parsed.data.isActive === false) {
      return res.status(409).json({ status: 'error', message: 'You cannot deactivate your own admin account.' });
    }

    const updates = {};
    if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;
    if (parsed.data.fullName !== undefined) updates.fullName = parsed.data.fullName;

    const [updated] = await db
      .update(adminUsers)
      .set(updates)
      .where(eq(adminUsers.id, req.params.id))
      .returning({
        id: adminUsers.id,
        email: adminUsers.email,
        fullName: adminUsers.fullName,
        role: adminUsers.role,
        isActive: adminUsers.isActive,
        lastLoginAt: adminUsers.lastLoginAt,
        createdAt: adminUsers.createdAt,
      });

    if (!updated) {
      return res.status(404).json({ status: 'error', message: 'Admin user not found.' });
    }

    return res.json({ status: 'success', data: { admin: updated } });
  } catch (err) {
    return next(err);
  }
}
