import { eq } from 'drizzle-orm';
import env from '../config/env.js';
import db from '../config/database.js';
import {
  customers,
  orderItems,
  orders,
  payments,
  productVariants,
} from '../../database/schema/index.js';
import { verifyResendWebhookSignature } from '../utils/auth.js';
import { handleResendWebhookEvent } from '../services/campaign.service.js';
import { verifyPaystackSignature } from '../utils/paystack.js';
import { releaseReservedOrderStock } from './orders.controller.js';
import { sendOrderTransactionalEmail } from '../services/email.service.js';

/**
 * POST /api/v1/webhooks/resend
 * Verifies Resend (Svix) webhook signature and updates recipient delivery/bounce statuses.
 */
export async function receiveResendWebhook(req, res, next) {
  try {
    if (!env.RESEND_WEBHOOK_SECRET) {
      return res.status(503).json({
        status: 'error',
        message: 'Resend webhook verification is not configured.',
      });
    }

    const isValid = verifyResendWebhookSignature({
      rawBody: req.rawBody,
      svixId: req.get('svix-id'),
      svixTimestamp: req.get('svix-timestamp'),
      svixSignature: req.get('svix-signature'),
      webhookSecret: env.RESEND_WEBHOOK_SECRET,
    });

    if (!isValid) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid webhook signature.',
      });
    }

    const result = await handleResendWebhookEvent(req.body);

    return res.status(200).json({
      status: 'success',
      ...result,
    });
  } catch (error) {
    return next(error);
  }
}

function extractPaystackReference(event) {
  return (
    event?.data?.reference ||
    event?.data?.transaction_reference ||
    event?.data?.transaction?.reference ||
    null
  );
}

/**
 * POST /api/v1/webhooks/paystack
 * Verifies Paystack x-paystack-signature and processes charge.success, charge.failed,
 * and refund.processed events idempotently.
 */
export async function receivePaystackWebhook(req, res, next) {
  try {
    if (!env.PAYSTACK_SECRET_KEY) {
      return res.status(503).json({ status: 'error', message: 'Paystack is not configured.' });
    }

    if (
      !verifyPaystackSignature({
        rawBody: req.rawBody,
        signature: req.get('x-paystack-signature'),
        secret: env.PAYSTACK_SECRET_KEY,
      })
    ) {
      return res.status(401).json({ status: 'error', message: 'Invalid webhook signature.' });
    }

    const event = req.body;
    const reference = extractPaystackReference(event);
    if (!reference) {
      return res.status(200).json({ status: 'success', processed: false });
    }

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.providerReference, reference))
      .limit(1);

    if (!payment) {
      return res.status(200).json({ status: 'success', processed: false });
    }

    let emailNotification = null;

    if (event.event === 'charge.success' && event.data?.amount === payment.amountMinor) {
      const outcome = await db.transaction(async (tx) => {
        const [lockedPayment] = await tx
          .select()
          .from(payments)
          .where(eq(payments.id, payment.id))
          .for('update');

        if (!lockedPayment || lockedPayment.status === 'succeeded') {
          return { changed: false };
        }

        const now = new Date();
        await tx
          .update(payments)
          .set({ status: 'succeeded', paidAt: now, rawEvent: event })
          .where(eq(payments.id, lockedPayment.id));

        const [paidOrder] = await tx
          .update(orders)
          .set({ status: 'paid', paidAt: now })
          .where(eq(orders.id, lockedPayment.orderId))
          .returning();

        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, lockedPayment.orderId));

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
              .where(eq(productVariants.id, item.variantId));
          }
        }

        return { changed: true, order: paidOrder, items };
      });

      if (outcome.changed) {
        emailNotification = { type: 'receipt', order: outcome.order, items: outcome.items };
      }
    } else if (event.event === 'charge.failed') {
      await db.transaction(async (tx) => {
        const [lockedPayment] = await tx
          .select()
          .from(payments)
          .where(eq(payments.id, payment.id))
          .for('update');

        if (!lockedPayment || lockedPayment.status !== 'pending') {
          return;
        }

        await tx
          .update(payments)
          .set({ status: 'failed', rawEvent: event })
          .where(eq(payments.id, lockedPayment.id));

        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, lockedPayment.orderId))
          .for('update');

        if (order && order.status === 'pending_payment') {
          await releaseReservedOrderStock(tx, order.id);
          await tx
            .update(orders)
            .set({ status: 'cancelled' })
            .where(eq(orders.id, order.id));
        }
      });
    } else if (event.event === 'refund.processed') {
      const outcome = await db.transaction(async (tx) => {
        const [lockedPayment] = await tx
          .select()
          .from(payments)
          .where(eq(payments.id, payment.id))
          .for('update');

        if (!lockedPayment || lockedPayment.status === 'refunded') {
          return { changed: false };
        }

        await tx
          .update(payments)
          .set({ status: 'refunded', rawEvent: event })
          .where(eq(payments.id, lockedPayment.id));

        const [refundedOrder] = await tx
          .update(orders)
          .set({ status: 'refunded' })
          .where(eq(orders.id, lockedPayment.orderId))
          .returning();

        return { changed: true, order: refundedOrder, items: [] };
      });

      if (outcome.changed && outcome.order) {
        emailNotification = { type: 'refunded', order: outcome.order, items: [] };
      }
    }

    if (emailNotification) {
      const [customer] = await db
        .select({ email: customers.email, firstName: customers.firstName })
        .from(customers)
        .where(eq(customers.id, emailNotification.order.customerId))
        .limit(1);
      const recipient = customer || (emailNotification.order.guestEmail
        ? { email: emailNotification.order.guestEmail, firstName: emailNotification.order.shippingAddressSnapshot?.recipientName }
        : null);
      if (recipient) {
        sendOrderTransactionalEmail({
          type: emailNotification.type,
          to: recipient.email,
          firstName: recipient.firstName,
          order: emailNotification.order,
          items: emailNotification.items,
        }).catch(() => undefined);
      }
    }

    return res.json({ status: 'success', processed: true });
  } catch (error) {
    return next(error);
  }
}
