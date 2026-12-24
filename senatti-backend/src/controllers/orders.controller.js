import crypto from 'node:crypto';
import { and, count, desc, eq, gt, ilike, or } from 'drizzle-orm';
import db from '../config/database.js';
import env from '../config/env.js';
import {
  cartItems,
  carts,
  customerAddresses,
  customers,
  orderItems,
  orders,
  payments,
  productVariants,
  products,
  vouchers,
} from '../../database/schema/index.js';
import { initializePaystack, refundPaystack, verifyPaystack } from '../services/paystack.service.js';
import { previewVoucherForOrder, redeemVoucherForOrderInTx } from '../services/voucher.service.js';
import { sendOrderTransactionalEmail } from '../services/email.service.js';
import { calculateShippingMinor } from '../utils/shipping.js';
import { parseCookies } from '../utils/auth.js';

const fail = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

export const ALLOWED_ORDER_TRANSITIONS = {
  paid: ['processing', 'shipped'],
  processing: ['shipped'],
  shipped: ['delivered'],
};

async function findOwnOrder(id, customerId) {
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.customerId, customerId)))
    .limit(1);
  return rows[0] || null;
}

const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');

function deterministicGuestOrderToken(req, idempotencyKey) {
  const cartToken = guestCartToken(req);
  if (!cartToken) throw fail('Guest cart token is required.', 401);
  if (!env.CUSTOMER_AUTH_SECRET || env.CUSTOMER_AUTH_SECRET.length < 32) {
    throw fail('Guest checkout signing is not configured.', 503);
  }
  return crypto.createHmac('sha256', env.CUSTOMER_AUTH_SECRET)
    .update(`${cartToken}:${idempotencyKey}`)
    .digest('base64url');
}

function guestCartToken(req) {
  return req.get('x-cart-token') || parseCookies(req.headers.cookie).senatti_cart || null;
}

function guestOrderToken(req) {
  return req.get('x-order-token') || null;
}

async function findGuestCart(req, executor = db) {
  const token = guestCartToken(req);
  if (!token) throw fail('Guest cart token is required.', 401);
  const [cart] = await executor.select().from(carts).where(and(
    eq(carts.guestTokenHash, tokenHash(token)),
    eq(carts.status, 'active'),
    gt(carts.expiresAt, new Date()),
  )).limit(1);
  if (!cart) throw fail('Active guest cart not found.', 404);
  return cart;
}

async function findAuthorizedOrder(req) {
  if (req.customer) return findOwnOrder(req.params.id, req.customer.id);
  const token = guestOrderToken(req);
  if (!token) return null;
  const [order] = await db.select().from(orders).where(and(
    eq(orders.id, req.params.id),
    eq(orders.guestTokenHash, tokenHash(token)),
  )).limit(1);
  return order || null;
}

async function loadActiveCartLines(req, executor = db) {
  let cart = req.customer
    ? (await executor.select().from(carts).where(and(eq(carts.customerId, req.customer.id), eq(carts.status, 'active'))).limit(1))[0]
    : await findGuestCart(req, executor);
  if (!cart && req.customer) {
    cart = await findGuestCart(req, executor);
  }
  if (!cart) {
    throw fail('Active cart not found.', 404);
  }

  const lines = await executor
    .select({ i: cartItems, v: productVariants, p: products })
    .from(cartItems)
    .innerJoin(productVariants, eq(cartItems.variantId, productVariants.id))
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.cartId, cart.id));

  if (!lines.length) {
    throw fail('Cart is empty.', 400);
  }

  return { cart, lines };
}

export async function quote(req, res, next) {
  try {
    const { addressId, voucherCode, shippingAddress } = req.body || {};
    let address = shippingAddress || null;
    if (addressId) {
      const [found] = await db
        .select()
        .from(customerAddresses)
        .where(
          and(
            eq(customerAddresses.id, addressId),
            eq(customerAddresses.customerId, req.customer.id)
          )
        )
        .limit(1);
      if (!found) {
        throw fail('Shipping address not found.', 404);
      }
      address = found;
    }
    if (!req.customer && (!req.body?.guestEmail || !address)) {
      throw fail('Guest email and shippingAddress are required for a guest quote.');
    }

    const { cart, lines } = await loadActiveCartLines(req);
    let subtotalMinor = 0;
    const quotedItems = lines.map((x) => {
      if (!x.v.isActive || !x.p.isActive || x.v.stockQty - x.v.reservedQty < x.i.quantity) {
        throw fail('One or more items are unavailable.', 409);
      }
      const unitPriceMinor = x.v.priceOverrideMinor ?? x.p.priceMinor;
      const lineTotalMinor = x.i.quantity * unitPriceMinor;
      subtotalMinor += lineTotalMinor;
      return {
        variantId: x.v.id,
        productId: x.p.id,
        productName: x.p.name,
        sku: x.v.sku,
        size: x.v.size,
        quantity: x.i.quantity,
        unitPriceMinor,
        lineTotalMinor,
      };
    });

    const shippingMinor = calculateShippingMinor({ subtotalMinor, address });
    const preVoucherTotal = subtotalMinor + shippingMinor;

    let voucherDiscountMinor = 0;
    let voucher = null;
    if (voucherCode) {
      const preview = await previewVoucherForOrder({
        code: voucherCode,
        currency: cart.currency,
        orderAmountMinor: preVoucherTotal,
        customerEmail: req.customer?.email || req.body?.guestEmail,
      });
      voucherDiscountMinor = preview.discountMinor;
      voucher = preview.voucher;
    }

    const totalMinor = Math.max(0, preVoucherTotal - voucherDiscountMinor);

    return res.json({
      status: 'success',
      data: {
        quote: {
          currency: cart.currency,
          subtotalMinor,
          shippingMinor,
          voucherDiscountMinor,
          totalMinor,
          requiresPayment: totalMinor > 0,
          voucher,
          items: quotedItems,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function createOrderFromCart(req) {
  const { idempotencyKey, addressId, voucherCode, guestEmail, shippingAddress } = req.body || {};
  if (!idempotencyKey || (!req.customer && (!guestEmail || !shippingAddress))) {
    throw fail('idempotencyKey and guest email/address (or an account addressId) are required.');
  }

  const [prior] = await db
    .select()
    .from(orders)
    .where(eq(orders.idempotencyKey, idempotencyKey))
    .limit(1);
  if (prior) {
    const retryToken = req.customer ? null : deterministicGuestOrderToken(req, idempotencyKey);
    if (!req.customer && (!prior.guestTokenHash || tokenHash(retryToken) !== prior.guestTokenHash || prior.guestEmail !== String(guestEmail).trim().toLowerCase())) {
      throw fail('This idempotency key belongs to a different checkout.', 409);
    }
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, prior.id));
    return { order: prior, items, duplicate: true, guestOrderToken: retryToken };
  }

  let address = shippingAddress || null;
  if (req.customer && addressId) {
    const [savedAddress] = await db
      .select()
      .from(customerAddresses)
      .where(and(eq(customerAddresses.id, addressId), eq(customerAddresses.customerId, req.customer.id)))
      .limit(1);
    if (!savedAddress) throw fail('Shipping address not found.', 404);
    address = savedAddress;
  }
  if (!address || !address.recipientName || !address.phone || !address.line1 || !address.city || !address.state || !address.country) {
    throw fail('Complete shipping address details are required.');
  }
  const email = req.customer?.email || String(guestEmail).trim().toLowerCase();
  const rawGuestOrderToken = req.customer ? null : deterministicGuestOrderToken(req, idempotencyKey);

  return db.transaction(async (tx) => {
    const { cart, lines } = await loadActiveCartLines(req, tx);

    let subtotalMinor = 0;
    const lockedVariants = [];
    for (const x of lines) {
      const [lockedVariant] = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, x.v.id))
        .for('update');
      if (
        !lockedVariant ||
        !lockedVariant.isActive ||
        !x.p.isActive ||
        lockedVariant.stockQty - lockedVariant.reservedQty < x.i.quantity
      ) {
        throw fail('One or more items are unavailable.', 409);
      }
      const unitPriceMinor = lockedVariant.priceOverrideMinor ?? x.p.priceMinor;
      subtotalMinor += x.i.quantity * unitPriceMinor;
      lockedVariants.push({ line: x, lockedVariant, unitPriceMinor });
    }

    const shippingMinor = calculateShippingMinor({ subtotalMinor, address });
    const preVoucherTotal = subtotalMinor + shippingMinor;
    const orderId = crypto.randomUUID();
    const orderNumber = `SEN-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    let voucherId = null;
    let voucherDiscountMinor = 0;
    if (voucherCode) {
      const redeemed = await redeemVoucherForOrderInTx(tx, {
        code: voucherCode,
        currency: cart.currency,
        orderAmountMinor: preVoucherTotal,
        customerId: req.customer?.id,
        customerEmail: email,
        orderId,
        orderNumber,
      });
      voucherId = redeemed.voucher.id;
      voucherDiscountMinor = redeemed.discountMinor;
    }

    const totalMinor = Math.max(0, preVoucherTotal - voucherDiscountMinor);
    const isZeroTotal = totalMinor === 0;
    const now = new Date();

    for (const { line, lockedVariant } of lockedVariants) {
      if (isZeroTotal) {
        await tx
          .update(productVariants)
          .set({ stockQty: lockedVariant.stockQty - line.i.quantity })
          .where(eq(productVariants.id, lockedVariant.id));
      } else {
        await tx
          .update(productVariants)
          .set({ reservedQty: lockedVariant.reservedQty + line.i.quantity })
          .where(eq(productVariants.id, lockedVariant.id));
      }
    }

    const [order] = await tx
      .insert(orders)
      .values({
        id: orderId,
        orderNumber,
        customerId: req.customer?.id || null,
        guestEmail: req.customer ? null : email,
        guestTokenHash: rawGuestOrderToken ? tokenHash(rawGuestOrderToken) : null,
        status: isZeroTotal ? 'paid' : 'pending_payment',
        currency: cart.currency,
        subtotalMinor,
        shippingMinor,
        voucherDiscountMinor,
        totalMinor,
        shippingAddressSnapshot: address,
        voucherId,
        idempotencyKey,
        isTest: env.NODE_ENV !== 'production' || env.PAYSTACK_SECRET_KEY.startsWith('sk_test_'),
        paidAt: isZeroTotal ? now : null,
      })
      .returning();

    const insertedItems = await tx
      .insert(orderItems)
      .values(
        lockedVariants.map(({ line, lockedVariant, unitPriceMinor }) => ({
          orderId: order.id,
          productId: line.p.id,
          variantId: lockedVariant.id,
          productNameSnapshot: line.p.name,
          skuSnapshot: lockedVariant.sku,
          sizeSnapshot: lockedVariant.size,
          quantity: line.i.quantity,
          unitPriceMinor,
          lineTotalMinor: line.i.quantity * unitPriceMinor,
          measurements: line.i.measurements,
        }))
      )
      .returning();

    await tx.update(carts).set({ status: 'converted' }).where(eq(carts.id, cart.id));

    return { order, items: insertedItems, duplicate: false, guestOrderToken: rawGuestOrderToken };
  });
}

export async function checkout(req, res, next) {
  try {
    const result = await createOrderFromCart(req);
    let payment = null;

    if (result.order.totalMinor > 0) {
      [payment] = await db
        .select()
        .from(payments)
        .where(eq(payments.orderId, result.order.id))
        .limit(1);

      if (!payment) {
        const ref = `sen_${result.order.id.replaceAll('-', '')}`;
        const requestOrigin = req.get('origin');
        const fallbackOrigin = requestOrigin || env.FRONTEND_URL.replace(/\/+$/, '');
        const callbackBase =
          env.PAYSTACK_CALLBACK_URL ||
          `${fallbackOrigin.replace(/\/+$/, '')}/payment/callback`;
        const callbackUrl = new URL(callbackBase);
        callbackUrl.searchParams.set('orderId', result.order.id);
        const paystackData = await initializePaystack({
          email: result.order.guestEmail || req.customer?.email,
          amount: result.order.totalMinor,
          currency: result.order.currency,
          reference: ref,
          callback_url: callbackUrl.toString(),
          metadata: { orderId: result.order.id, orderNumber: result.order.orderNumber },
        });
        [payment] = await db
          .insert(payments)
          .values({
            customerId: req.customer?.id || null,
            orderId: result.order.id,
            providerReference: ref,
            accessCode: paystackData.access_code,
            authorizationUrl: paystackData.authorization_url,
            amountMinor: result.order.totalMinor,
            currency: result.order.currency,
          })
          .returning();
      }
    }

    if (!result.duplicate) {
      sendOrderTransactionalEmail({
        type: 'confirmation',
        to: result.order.guestEmail || req.customer?.email,
        firstName: req.customer?.firstName || result.order.shippingAddressSnapshot?.recipientName,
        order: result.order,
        items: result.items,
      }).catch(() => undefined);
    }

    return res.status(result.duplicate ? 200 : 201).json({
      status: 'success',
      duplicate: result.duplicate,
      data: { order: result.order, payment, ...(result.guestOrderToken ? { guestOrderToken: result.guestOrderToken } : {}) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function list(req, res, next) {
  try {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.customerId, req.customer.id))
      .orderBy(desc(orders.createdAt));
    return res.json({ status: 'success', data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function detail(req, res, next) {
  try {
    const order = await findAuthorizedOrder(req);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .limit(1);
    return res.json({ status: 'success', data: { order, items, payment: payment || null } });
  } catch (err) {
    return next(err);
  }
}

export async function verify(req, res, next) {
  try {
    const order = await findAuthorizedOrder(req);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }
    if (order.totalMinor === 0 || order.status === 'paid') {
      return res.json({ status: 'success', data: { verified: true, order } });
    }

      const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .limit(1);
    if (!payment) {
      return res.status(404).json({ status: 'error', message: 'Payment record not found.' });
    }

    const data = await verifyPaystack(payment.providerReference);
    if (data.status === 'success' && data.amount === payment.amountMinor) {
      const updated = await db.transaction(async (tx) => {
        const [lockedPayment] = await tx
          .select()
          .from(payments)
          .where(eq(payments.id, payment.id))
          .for('update');
        if (lockedPayment.status === 'succeeded') {
          return { alreadyPaid: true, order };
        }
        const now = new Date();
        await tx
          .update(payments)
          .set({ status: 'succeeded', paidAt: now, rawEvent: data })
          .where(eq(payments.id, payment.id));
        const [paidOrder] = await tx
          .update(orders)
          .set({ status: 'paid', paidAt: now })
          .where(eq(orders.id, order.id))
          .returning();

        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
        for (const item of items) {
          const [v] = await tx
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, item.variantId))
            .for('update');
          if (v) {
            await tx
              .update(productVariants)
              .set({
                stockQty: Math.max(0, v.stockQty - item.quantity),
                reservedQty: Math.max(0, v.reservedQty - item.quantity),
              })
              .where(eq(productVariants.id, v.id));
          }
        }
        return { alreadyPaid: false, order: paidOrder, items };
      });

      if (!updated.alreadyPaid) {
        sendOrderTransactionalEmail({
          type: 'receipt',
            to: order.guestEmail || req.customer?.email,
          firstName: req.customer?.firstName || order.shippingAddressSnapshot?.recipientName,
          order: updated.order,
          items: updated.items,
        }).catch(() => undefined);
      }

      return res.json({ status: 'success', data: { verified: true, order: updated.order } });
    }

    return res.json({ status: 'success', data: { verified: false, order } });
  } catch (err) {
    return next(err);
  }
}

export async function releaseReservedOrderStock(tx, orderId) {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const item of items) {
    const [variant] = await tx
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, item.variantId))
      .for('update');
    if (variant) {
      await tx
        .update(productVariants)
        .set({ reservedQty: Math.max(0, variant.reservedQty - item.quantity) })
        .where(eq(productVariants.id, variant.id));
    }
  }
}

export async function cancel(req, res, next) {
  try {
    const order = await findAuthorizedOrder(req);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }
    if (order.status !== 'pending_payment') {
      return res.status(409).json({
        status: 'error',
        message: 'Only unpaid orders can be cancelled.',
      });
    }

    await db.transaction(async (tx) => {
      await releaseReservedOrderStock(tx, order.id);
      await tx.update(orders).set({ status: 'cancelled' }).where(eq(orders.id, order.id));
      await tx.update(payments).set({ status: 'failed' }).where(eq(payments.orderId, order.id));
    });

    return res.json({ status: 'success', message: 'Order cancelled.' });
  } catch (err) {
    return next(err);
  }
}

export async function adminList(req, res, next) {
  try {
    const page = Math.max(1, parseInt(String(req.query?.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query?.limit || '20'), 10) || 20));
    const offset = (page - 1) * limit;
    const status = typeof req.query?.status === 'string' && req.query.status.trim() ? req.query.status.trim() : '';
    const search = typeof req.query?.search === 'string' && req.query.search.trim() ? req.query.search.trim() : '';

    const filters = [];
    if (status) filters.push(eq(orders.status, status));
    if (search) {
      const pattern = `%${search}%`;
      filters.push(
        or(
          ilike(orders.orderNumber, pattern),
          ilike(orders.guestEmail, pattern),
          ilike(customers.email, pattern),
          ilike(customers.firstName, pattern),
          ilike(customers.lastName, pattern)
        )
      );
    }
    const where = filters.length ? and(...filters) : undefined;

    const totalQuery = db
      .select({ total: count() })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id));

    const rowsQuery = db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        customerId: orders.customerId,
        guestEmail: orders.guestEmail,
        status: orders.status,
        currency: orders.currency,
        subtotalMinor: orders.subtotalMinor,
        shippingMinor: orders.shippingMinor,
        voucherDiscountMinor: orders.voucherDiscountMinor,
        totalMinor: orders.totalMinor,
        voucherId: orders.voucherId,
        paidAt: orders.paidAt,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        customerEmail: customers.email,
        customerFirstName: customers.firstName,
        customerLastName: customers.lastName,
        paymentStatus: payments.status,
        paymentReference: payments.providerReference,
      })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id))
      .leftJoin(payments, eq(payments.orderId, orders.id))
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ total }] = where ? await totalQuery.where(where) : await totalQuery;
    const rows = where ? await rowsQuery.where(where) : await rowsQuery;
    const totalCount = Number(total) || 0;
    const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

    return res.json({
      status: 'success',
      data: rows,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function adminDetail(req, res, next) {
  try {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, req.params.id))
      .limit(1);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }
    const [items, [payment], customerRow, voucherRow] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db.select().from(payments).where(eq(payments.orderId, order.id)).limit(1),
      order.customerId
        ? db
            .select({
              id: customers.id,
              firstName: customers.firstName,
              lastName: customers.lastName,
              email: customers.email,
              phone: customers.phone,
            })
            .from(customers)
            .where(eq(customers.id, order.customerId))
            .limit(1)
        : Promise.resolve([]),
      order.voucherId
        ? db
            .select({
              id: vouchers.id,
              codeLastFour: vouchers.codeLastFour,
              currency: vouchers.currency,
              status: vouchers.status,
            })
            .from(vouchers)
            .where(eq(vouchers.id, order.voucherId))
            .limit(1)
        : Promise.resolve([]),
    ]);

    return res.json({
      status: 'success',
      data: {
        order,
        items,
        payment: payment || null,
        customer: customerRow[0] || null,
        voucher: voucherRow[0] || null,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const nextStatus = req.body?.status;
    if (!['processing', 'shipped', 'delivered'].includes(nextStatus)) {
      return res.status(400).json({ status: 'error', message: 'Invalid fulfillment status.' });
    }

    const [existing] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, req.params.id))
      .limit(1);
    if (!existing) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }

    const allowedNext = ALLOWED_ORDER_TRANSITIONS[existing.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      return res.status(409).json({
        status: 'error',
        message: `Cannot transition order from '${existing.status}' to '${nextStatus}'.`,
      });
    }

    const [updated] = await db
      .update(orders)
      .set({ status: nextStatus })
      .where(and(eq(orders.id, existing.id), eq(orders.status, existing.status)))
      .returning();

    const [customer] = updated.customerId ? await db
      .select({ email: customers.email, firstName: customers.firstName })
      .from(customers)
      .where(eq(customers.id, updated.customerId))
      .limit(1) : [];
    const recipient = customer || (updated.guestEmail
      ? { email: updated.guestEmail, firstName: updated.shippingAddressSnapshot?.recipientName }
      : null);
    if (recipient) {
      sendOrderTransactionalEmail({
        type: nextStatus,
        to: recipient.email,
        firstName: recipient.firstName,
        order: updated,
      }).catch(() => undefined);
    }

    return res.json({ status: 'success', data: { order: updated } });
  } catch (err) {
    return next(err);
  }
}

export async function refund(req, res, next) {
  try {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, req.params.id))
      .limit(1);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found.' });
    }
    if (!['paid', 'processing', 'shipped', 'delivered'].includes(order.status)) {
      return res.status(409).json({
        status: 'error',
        message: 'Order cannot be refunded in its current state.',
      });
    }

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .limit(1);

    if (payment && payment.status === 'succeeded') {
      await refundPaystack(payment.providerReference);
    }

    const [updatedOrder] = await db.transaction(async (tx) => {
      if (payment) {
        await tx.update(payments).set({ status: 'refunded' }).where(eq(payments.id, payment.id));
      }
      return tx
        .update(orders)
        .set({ status: 'refunded' })
        .where(eq(orders.id, order.id))
        .returning();
    });

    const [customer] = updatedOrder.customerId ? await db
      .select({ email: customers.email, firstName: customers.firstName })
      .from(customers)
      .where(eq(customers.id, updatedOrder.customerId))
      .limit(1) : [];
    const recipient = customer || (updatedOrder.guestEmail
      ? { email: updatedOrder.guestEmail, firstName: updatedOrder.shippingAddressSnapshot?.recipientName }
      : null);
    if (recipient) {
      sendOrderTransactionalEmail({
        type: 'refunded',
        to: recipient.email,
        firstName: recipient.firstName,
        order: updatedOrder,
      }).catch(() => undefined);
    }

    return res.json({ status: 'success', message: 'Refund initiated.', data: { order: updatedOrder } });
  } catch (err) {
    return next(err);
  }
}
