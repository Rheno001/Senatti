import {
  waitlistRegistrationSchema,
  adminWaitlistQuerySchema,
} from '../utils/emailValidator.js';
import {
  registerSubscriber,
  listSubscribers,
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
      },
      data: result.subscribers,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
}
