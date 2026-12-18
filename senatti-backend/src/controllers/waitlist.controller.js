import env from '../config/env.js';
import { verifyUnsubscribeToken } from '../utils/auth.js';
import { eq } from 'drizzle-orm';
import db from '../config/database.js';
import { waitlistSubscribers } from '../../database/schema/index.js';
import {
  waitlistRegistrationSchema,
  adminWaitlistQuerySchema,
} from '../utils/emailValidator.js';
import {
  registerSubscriber,
  listSubscribers,
  issueWaitlistInvitation,
} from '../services/waitlist.service.js';

/**
 * Formats Zod validation issues into clean field-level messages.
 */
function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

/**
 * POST /api/v1/waitlist
 * Public endpoint to register an email address on the Senatti waitlist.
 */
export async function joinWaitlist(req, res, next) {
  try {
    const parsed = waitlistRegistrationSchema.safeParse(req.body ?? {});

    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid waitlist registration data.',
        errors: formatZodIssues(parsed.error.issues),
      });
    }

    const result = await registerSubscriber(parsed.data);

    if (result.alreadyRegistered) {
      return res.status(409).json({
        status: 'conflict',
        alreadyRegistered: true,
        message: 'This email is already registered on the waitlist.',
      });
    }

    return res.status(201).json({
      status: 'success',
      emailSent: result.emailSent,
      message: result.emailSent
        ? 'Successfully joined the waitlist. A confirmation email has been sent.'
        : 'You have been added to the waitlist, though we could not send a confirmation email right now.',
      data: result.subscriber,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/v1/admin/waitlist
 * Admin endpoint to list waitlist subscribers with pagination, search, and status filtering.
 */
export async function getWaitlistSubscribers(req, res, next) {
  try {
    const parsed = adminWaitlistQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid query parameters.',
        errors: formatZodIssues(parsed.error.issues),
      });
    }

    const result = await listSubscribers(parsed.data);

    return res.status(200).json({
      status: 'success',
      summary: {
        totalSignups: result.totalSignups,
        eligibleSignups: result.eligibleSignups,
      },
      data: result.subscribers,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET / POST /api/v1/waitlist/unsubscribe
 * Public signed-token unsubscribe handler for waitlist email compliance.
 */
export async function unsubscribeFromWaitlist(req, res, next) {
  try {
    const token = typeof req.query?.token === 'string' ? req.query.token : '';
    const secret = env.UNSUBSCRIBE_SECRET || env.ADMIN_AUTH_SECRET;
    const verified = verifyUnsubscribeToken(token, secret);

    if (!verified) {
      if (req.method === 'POST') {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid or expired unsubscribe token.',
        });
      }
      return res
        .status(400)
        .type('html')
        .send(
          renderUnsubscribePage({
            title: 'Unsubscribe link invalid',
            heading: 'Unable to process request',
            body: 'This unsubscribe link is invalid or incomplete. Please contact info@senatti.co if you need assistance.',
          })
        );
    }

    await db
      .update(waitlistSubscribers)
      .set({
        status: 'unsubscribed',
        marketingConsent: false,
      })
      .where(eq(waitlistSubscribers.id, verified.subscriberId));

    if (req.method === 'POST') {
      return res.status(200).json({
        status: 'success',
        message: 'You have been unsubscribed from Senatti waitlist updates.',
      });
    }

    return res
      .status(200)
      .type('html')
      .send(
        renderUnsubscribePage({
          title: 'Unsubscribed — SENATTI',
          heading: 'You have been unsubscribed',
          body: 'Your email address has been removed from future Senatti waitlist updates and collection emails.',
        })
      );
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/v1/admin/waitlist/invite/:id
 * Admin endpoint to issue a waitlist invitation to a subscriber.
 */
export async function inviteWaitlistSubscriber(req, res, next) {
  try {
    const result = await issueWaitlistInvitation(req.params.id);
    return res.status(201).json({
      status: 'success',
      data: {
        subscriber: result.subscriber,
        expiresAt: result.expiresAt,
        emailSent: result.emailSent,
        ...(env.NODE_ENV !== 'production' ? { developmentInviteUrl: result.inviteUrl } : {}),
      },
    });
  } catch (error) {
    return next(error);
  }
}

function renderUnsubscribePage({ title, heading, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:40px 16px;background:#f4f1eb;color:#2e2420;font-family:Georgia,'Times New Roman',serif;">
  <div style="max-width:520px;margin:48px auto;padding:40px 32px;border:1px solid #cfc7bc;background:#f4f1eb;text-align:center;">
    <p style="margin:0 0 14px 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#63584f;">
      SENATTI
    </p>
    <h1 style="margin:0 0 16px 0;font-size:28px;font-weight:400;color:#2e2420;">
      ${heading}
    </h1>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#63584f;">
      ${body}
    </p>
    <a href="https://senatti.co" style="display:inline-block;padding:12px 24px;background:#3b2321;color:#f4f1eb;text-decoration:none;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;">
      Return to Senatti
    </a>
  </div>
</body>
</html>`;
}
