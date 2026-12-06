import env from '../config/env.js';
import { verifyResendWebhookSignature } from '../utils/auth.js';
import { handleResendWebhookEvent } from '../services/campaign.service.js';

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
