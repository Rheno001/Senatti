import { z } from 'zod';
import {
  createAndStartCampaign,
  getCampaignDetails,
  listCampaigns,
  previewCampaignEmail,
  retryFailedRecipients,
  sendAdminTestEmail,
} from '../services/campaign.service.js';

const subjectSchema = z
  .string({ required_error: 'Subject is required' })
  .trim()
  .min(1, 'Subject is required')
  .max(180, 'Subject must be 180 characters or fewer');

const messageSchema = z
  .string({ required_error: 'Message is required' })
  .trim()
  .min(1, 'Message is required')
  .max(10000, 'Message must be 10,000 characters or fewer');

const previewSchema = z.object({
  subject: subjectSchema,
  message: messageSchema,
  sampleSubscriberId: z.string().uuid('Invalid sample subscriber ID').optional(),
});

const testEmailSchema = z.object({
  subject: subjectSchema,
  message: messageSchema,
});

const createCampaignSchema = z
  .object({
    subject: subjectSchema,
    message: messageSchema,
    mode: z.enum(['all', 'selected', 'individual']),
    subscriberIds: z.array(z.string().uuid('Invalid subscriber ID')).max(1000).optional().default([]),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'selected' && data.subscriberIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['subscriberIds'],
        message: 'Select at least one waitlist subscriber.',
      });
    }
    if (data.mode === 'individual' && data.subscriberIds.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['subscriberIds'],
        message: 'Select exactly one waitlist subscriber for an individual send.',
      });
    }
  });

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

const uuidParamSchema = z.string().uuid('Invalid campaign ID');

function formatIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

function getRequestBaseUrl(req) {
  const proto = req.protocol || 'https';
  const host = req.get('host');
  return host ? `${proto}://${host}` : '';
}

/**
 * POST /api/v1/admin/campaigns/preview
 */
export async function previewCampaign(req, res, next) {
  try {
    const parsed = previewSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid preview payload.',
        errors: formatIssues(parsed.error.issues),
      });
    }

    const rendered = await previewCampaignEmail({
      ...parsed.data,
      baseUrl: getRequestBaseUrl(req),
    });

    return res.status(200).json({
      status: 'success',
      data: rendered,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/v1/admin/campaigns/test
 */
export async function sendTestCampaignEmail(req, res, next) {
  try {
    const parsed = testEmailSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid test email payload.',
        errors: formatIssues(parsed.error.issues),
      });
    }

    const result = await sendAdminTestEmail({
      admin: req.admin,
      subject: parsed.data.subject,
      message: parsed.data.message,
      baseUrl: getRequestBaseUrl(req),
    });

    if (!result.success) {
      return res.status(result.statusCode || 502).json({
        status: 'error',
        message: result.error || 'Failed to send test email.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: `Test email sent to ${req.admin.email}.`,
      data: {
        recipient: req.admin.email,
        providerId: result.providerId,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/v1/admin/campaigns
 */
export async function createCampaign(req, res, next) {
  try {
    const parsed = createCampaignSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid campaign details.',
        errors: formatIssues(parsed.error.issues),
      });
    }

    const { duplicate, campaign } = await createAndStartCampaign({
      adminId: req.admin.id,
      subject: parsed.data.subject,
      message: parsed.data.message,
      mode: parsed.data.mode,
      subscriberIds: parsed.data.subscriberIds,
      idempotencyKey: parsed.data.idempotencyKey || null,
      baseUrl: getRequestBaseUrl(req),
    });

    return res.status(duplicate ? 200 : 202).json({
      status: 'success',
      duplicate,
      message: duplicate
        ? 'This campaign submission was already queued.'
        : `Campaign queued for ${campaign.totalRecipients} eligible ${campaign.totalRecipients === 1 ? 'recipient' : 'recipients'}.`,
      data: { campaign },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/v1/admin/campaigns
 */
export async function getCampaignHistory(req, res, next) {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid pagination parameters.',
        errors: formatIssues(parsed.error.issues),
      });
    }

    const result = await listCampaigns(parsed.data);

    return res.status(200).json({
      status: 'success',
      data: result.campaigns,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/v1/admin/campaigns/:id
 */
export async function getCampaignById(req, res, next) {
  try {
    const idParsed = uuidParamSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid campaign ID.',
      });
    }

    const details = await getCampaignDetails(idParsed.data);
    if (!details) {
      return res.status(404).json({
        status: 'error',
        message: 'Campaign not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: details,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/v1/admin/campaigns/:id/retry
 */
export async function retryCampaign(req, res, next) {
  try {
    const idParsed = uuidParamSchema.safeParse(req.params.id);
    if (!idParsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid campaign ID.',
      });
    }

    const result = await retryFailedRecipients(idParsed.data, {
      baseUrl: getRequestBaseUrl(req),
    });

    if (result.alreadyRunning) {
      return res.status(409).json({
        status: 'conflict',
        message: 'This campaign is currently being processed.',
      });
    }

    if (result.retriedCount === 0) {
      return res.status(200).json({
        status: 'success',
        message: 'There are no failed recipients to retry.',
        data: { campaign: result.campaign, retriedCount: 0 },
      });
    }

    return res.status(202).json({
      status: 'success',
      message: `Retrying delivery for ${result.retriedCount} failed ${result.retriedCount === 1 ? 'recipient' : 'recipients'}.`,
      data: { campaign: result.campaign, retriedCount: result.retriedCount },
    });
  } catch (error) {
    return next(error);
  }
}
