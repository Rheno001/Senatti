import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNull,
  ne,
} from 'drizzle-orm';
import db from '../config/database.js';
import env from '../config/env.js';
import {
  adminUsers,
  emailCampaignRecipients,
  emailCampaigns,
  emailLogs,
  waitlistSubscribers,
} from '../../database/schema/index.js';
import { signUnsubscribeToken } from '../utils/auth.js';
import {
  buildCampaignEmailContent,
  sendCampaignEmail,
} from './email.service.js';

const BATCH_SIZE = 10;
const TRANSIENT_MAX_RETRIES = 2;
const activeCampaignIds = new Set();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolves the public backend base URL used for one-click unsubscribe links.
 */
export function resolveBackendBaseUrl(fallbackBaseUrl = '') {
  if (env.BACKEND_URL) {
    return env.BACKEND_URL.replace(/\/+$/, '');
  }
  if (fallbackBaseUrl) {
    return fallbackBaseUrl.replace(/\/+$/, '');
  }
  return env.NODE_ENV === 'production'
    ? 'https://senatti.onrender.com'
    : `http://localhost:${env.PORT || 5000}`;
}

/**
 * Generates a signed one-click unsubscribe URL for a subscriber.
 */
export function buildUnsubscribeUrl({ subscriberId, email, baseUrl }) {
  const secret = env.UNSUBSCRIBE_SECRET || env.ADMIN_AUTH_SECRET;
  if (!secret || secret.length < 32 || !subscriberId) {
    return '';
  }
  const token = signUnsubscribeToken({ subscriberId, email }, secret);
  return `${resolveBackendBaseUrl(baseUrl)}/api/v1/waitlist/unsubscribe?token=${encodeURIComponent(token)}`;
}

/**
 * Recalculates aggregate recipient counters and campaign status from persisted recipient rows.
 */
export async function syncCampaignStats(campaignId) {
  const rows = await db
    .select({
      status: emailCampaignRecipients.status,
      total: count(),
    })
    .from(emailCampaignRecipients)
    .where(eq(emailCampaignRecipients.campaignId, campaignId))
    .groupBy(emailCampaignRecipients.status);

  let pendingCount = 0;
  let acceptedOnlyCount = 0;
  let deliveredCount = 0;
  let bouncedCount = 0;
  let failedCount = 0;

  for (const row of rows) {
    const n = Number(row.total) || 0;
    if (row.status === 'pending') pendingCount = n;
    else if (row.status === 'accepted') acceptedOnlyCount = n;
    else if (row.status === 'delivered') deliveredCount = n;
    else if (row.status === 'bounced') bouncedCount = n;
    else if (row.status === 'failed') failedCount = n;
  }

  // Accepted by Resend includes rows that subsequently transitioned to delivered or bounced
  const acceptedCount = acceptedOnlyCount + deliveredCount + bouncedCount;

  let nextStatus = 'sending';
  let completedAt = null;

  if (pendingCount === 0) {
    completedAt = new Date();
    if (acceptedCount > 0 && failedCount === 0) {
      nextStatus = 'completed';
    } else if (acceptedCount > 0 && failedCount > 0) {
      nextStatus = 'partial';
    } else {
      nextStatus = 'failed';
    }
  }

  const [updated] = await db
    .update(emailCampaigns)
    .set({
      acceptedCount,
      deliveredCount,
      bouncedCount,
      failedCount,
      status: nextStatus,
      completedAt,
    })
    .where(eq(emailCampaigns.id, campaignId))
    .returning();

  return updated;
}

/**
 * Previews a campaign email using the fixed Senatti branded template.
 */
export async function previewCampaignEmail({
  subject,
  message,
  sampleSubscriberId,
  baseUrl = '',
}) {
  let recipient = { firstName: 'Amara', email: 'amara@example.com' };
  let unsubscribeUrl = '';

  if (sampleSubscriberId) {
    const rows = await db
      .select({
        id: waitlistSubscribers.id,
        firstName: waitlistSubscribers.firstName,
        email: waitlistSubscribers.email,
      })
      .from(waitlistSubscribers)
      .where(eq(waitlistSubscribers.id, sampleSubscriberId))
      .limit(1);

    if (rows.length > 0) {
      recipient = {
        firstName: rows[0].firstName,
        email: rows[0].email,
      };
      unsubscribeUrl = buildUnsubscribeUrl({
        subscriberId: rows[0].id,
        email: rows[0].email,
        baseUrl,
      });
    }
  }

  return buildCampaignEmailContent({
    subject,
    message,
    recipient,
    unsubscribeUrl,
    logoMode: 'data-uri',
  });
}

/**
 * Sends a test email exclusively to the authenticated admin's own email address.
 */
export async function sendAdminTestEmail(
  { admin, subject, message, baseUrl = '' },
  { emailSender = sendCampaignEmail } = {}
) {
  const firstWord =
    typeof admin.fullName === 'string' && admin.fullName.trim()
      ? admin.fullName.trim().split(/\s+/)[0]
      : 'Admin';

  const result = await emailSender({
    to: admin.email,
    subject,
    message,
    recipient: { firstName: firstWord, email: admin.email },
    unsubscribeUrl: '',
    baseUrl,
  });

  return result;
}

/**
 * Creates a waitlist campaign in Neon from eligible database subscribers and starts async batch delivery.
 */
export async function createAndStartCampaign(
  { adminId, subject, message, mode, subscriberIds = [], idempotencyKey = null, baseUrl = '' },
  { startAsync = true, emailSender = sendCampaignEmail, delayMs = env.RESEND_RATE_LIMIT_MS } = {}
) {
  if (idempotencyKey) {
    const existing = await db
      .select()
      .from(emailCampaigns)
      .where(eq(emailCampaigns.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existing.length > 0) {
      return { duplicate: true, campaign: existing[0] };
    }
  }

  const baseEligibility = and(
    ne(waitlistSubscribers.status, 'unsubscribed'),
    isNull(waitlistSubscribers.bouncedAt)
  );

  let eligibleQuery;
  if (mode === 'all') {
    eligibleQuery = db
      .select({
        id: waitlistSubscribers.id,
        firstName: waitlistSubscribers.firstName,
        email: waitlistSubscribers.email,
      })
      .from(waitlistSubscribers)
      .where(baseEligibility);
  } else {
    const uniqueIds = [...new Set(subscriberIds)];
    eligibleQuery = db
      .select({
        id: waitlistSubscribers.id,
        firstName: waitlistSubscribers.firstName,
        email: waitlistSubscribers.email,
      })
      .from(waitlistSubscribers)
      .where(and(baseEligibility, inArray(waitlistSubscribers.id, uniqueIds)));
  }

  const eligibleSubscribers = await eligibleQuery;

  if (eligibleSubscribers.length === 0) {
    const err = new Error('No eligible waitlist subscribers matched your selection.');
    err.statusCode = 400;
    throw err;
  }

  let createdCampaign;
  try {
    createdCampaign = await db.transaction(async (tx) => {
      const [campaign] = await tx
        .insert(emailCampaigns)
        .values({
          subject: subject.trim(),
          message: message.trim(),
          recipientScope: mode,
          idempotencyKey: idempotencyKey || null,
          totalRecipients: eligibleSubscribers.length,
          status: 'queued',
          createdByAdminId: adminId,
        })
        .returning();

      const recipientRows = eligibleSubscribers.map((sub) => ({
        campaignId: campaign.id,
        subscriberId: sub.id,
        recipientEmail: sub.email,
        recipientFirstName: sub.firstName,
        status: 'pending',
      }));

      // Insert in chunks to stay well below PostgreSQL parameter limits
      for (let i = 0; i < recipientRows.length; i += 200) {
        await tx.insert(emailCampaignRecipients).values(recipientRows.slice(i, i + 200));
      }

      return campaign;
    });
  } catch (error) {
    if (error?.code === '23505' && idempotencyKey) {
      const existing = await db
        .select()
        .from(emailCampaigns)
        .where(eq(emailCampaigns.idempotencyKey, idempotencyKey))
        .limit(1);
      if (existing.length > 0) {
        return { duplicate: true, campaign: existing[0] };
      }
    }
    throw error;
  }

  if (startAsync) {
    setImmediate(() => {
      processCampaignInBackground(createdCampaign.id, {
        baseUrl,
        emailSender,
        delayMs,
      }).catch((err) => {
        console.error(`[Campaign Worker] Error processing campaign ${createdCampaign.id}:`, err.message);
      });
    });
  }

  return { duplicate: false, campaign: createdCampaign };
}

/**
 * Sends a single recipient email with bounded retry for transient provider/rate-limit errors.
 */
async function deliverWithRetry({ to, subject, message, recipient, unsubscribeUrl, emailSender, delayMs }) {
  let attempt = 0;
  let lastResult = null;

  while (attempt <= TRANSIENT_MAX_RETRIES) {
    attempt += 1;
    lastResult = await emailSender({
      to,
      subject,
      message,
      recipient,
      unsubscribeUrl,
    });

    if (lastResult.success) {
      return { result: lastResult, attempts: attempt };
    }

    const isTransient =
      lastResult.statusCode === 429 ||
      lastResult.statusCode >= 500 ||
      /rate limit|timeout|network|ECONNRESET/i.test(lastResult.error || '');

    if (!isTransient || attempt > TRANSIENT_MAX_RETRIES) {
      return { result: lastResult, attempts: attempt };
    }

    await sleep(Math.max(delayMs, 600) * attempt * 2);
  }

  return { result: lastResult, attempts: attempt };
}

/**
 * Processes pending recipients for a campaign in rate-paced batches.
 * Safe against concurrent runs and only touches rows in `pending` status.
 */
export async function processCampaignInBackground(
  campaignId,
  { baseUrl = '', emailSender = sendCampaignEmail, delayMs = env.RESEND_RATE_LIMIT_MS } = {}
) {
  if (activeCampaignIds.has(campaignId)) {
    return null;
  }

  activeCampaignIds.add(campaignId);
  try {
    const campaigns = await db
      .select()
      .from(emailCampaigns)
      .where(eq(emailCampaigns.id, campaignId))
      .limit(1);

    if (campaigns.length === 0) {
      return null;
    }

    const campaign = campaigns[0];

    await db
      .update(emailCampaigns)
      .set({ status: 'sending', completedAt: null })
      .where(eq(emailCampaigns.id, campaignId));

    while (true) {
      const pendingBatch = await db
        .select({
          id: emailCampaignRecipients.id,
          subscriberId: emailCampaignRecipients.subscriberId,
          recipientEmail: emailCampaignRecipients.recipientEmail,
          recipientFirstName: emailCampaignRecipients.recipientFirstName,
          attempts: emailCampaignRecipients.attempts,
        })
        .from(emailCampaignRecipients)
        .where(
          and(
            eq(emailCampaignRecipients.campaignId, campaignId),
            eq(emailCampaignRecipients.status, 'pending')
          )
        )
        .limit(BATCH_SIZE);

      if (pendingBatch.length === 0) {
        break;
      }

      for (let i = 0; i < pendingBatch.length; i += 1) {
        const item = pendingBatch[i];

        // Re-verify current subscriber eligibility before sending
        const subRows = await db
          .select({
            status: waitlistSubscribers.status,
            bouncedAt: waitlistSubscribers.bouncedAt,
            firstName: waitlistSubscribers.firstName,
            email: waitlistSubscribers.email,
          })
          .from(waitlistSubscribers)
          .where(eq(waitlistSubscribers.id, item.subscriberId))
          .limit(1);

        const currentSub = subRows[0];
        if (!currentSub || currentSub.status === 'unsubscribed' || currentSub.bouncedAt) {
          await db
            .update(emailCampaignRecipients)
            .set({
              status: 'failed',
              errorMessage: 'Skipped: subscriber unsubscribed or bounced before send.',
            })
            .where(eq(emailCampaignRecipients.id, item.id));
          continue;
        }

        const unsubscribeUrl = buildUnsubscribeUrl({
          subscriberId: item.subscriberId,
          email: currentSub.email,
          baseUrl,
        });

        const { result, attempts } = await deliverWithRetry({
          to: currentSub.email,
          subject: campaign.subject,
          message: campaign.message,
          recipient: {
            firstName: currentSub.firstName ?? item.recipientFirstName,
            email: currentSub.email,
          },
          unsubscribeUrl,
          emailSender,
          delayMs,
        });

        const sentAt = result.success ? new Date() : null;

        await db
          .update(emailCampaignRecipients)
          .set({
            status: result.success ? 'accepted' : 'failed',
            providerId: result.providerId || null,
            errorMessage: result.success ? null : (result.error || 'Email delivery failed.'),
            attempts: (item.attempts || 0) + attempts,
            sentAt,
          })
          .where(eq(emailCampaignRecipients.id, item.id));

        try {
          await db.insert(emailLogs).values({
            subscriberId: item.subscriberId,
            recipient: currentSub.email,
            emailType: 'waitlist_campaign',
            providerId: result.providerId || null,
            status: result.success ? 'sent' : 'failed',
            sentAt,
          });
        } catch {
          // Do not interrupt campaign batch if audit log insert fails
        }

        if (delayMs > 0) {
          await sleep(delayMs);
        }
      }

      await syncCampaignStats(campaignId);
    }

    return await syncCampaignStats(campaignId);
  } finally {
    activeCampaignIds.delete(campaignId);
  }
}

/**
 * Retries only failed recipients for a campaign; never resends accepted or delivered rows.
 */
export async function retryFailedRecipients(
  campaignId,
  { baseUrl = '', startAsync = true, emailSender = sendCampaignEmail, delayMs = env.RESEND_RATE_LIMIT_MS } = {}
) {
  const existing = await db
    .select()
    .from(emailCampaigns)
    .where(eq(emailCampaigns.id, campaignId))
    .limit(1);

  if (existing.length === 0) {
    const err = new Error('Campaign not found.');
    err.statusCode = 404;
    throw err;
  }

  if (activeCampaignIds.has(campaignId)) {
    return { alreadyRunning: true, retriedCount: 0, campaign: existing[0] };
  }

  const resetRows = await db
    .update(emailCampaignRecipients)
    .set({ status: 'pending', errorMessage: null })
    .where(
      and(
        eq(emailCampaignRecipients.campaignId, campaignId),
        eq(emailCampaignRecipients.status, 'failed')
      )
    )
    .returning({ id: emailCampaignRecipients.id });

  if (resetRows.length === 0) {
    return { alreadyRunning: false, retriedCount: 0, campaign: existing[0] };
  }

  const [updatedCampaign] = await db
    .update(emailCampaigns)
    .set({ status: 'queued', completedAt: null })
    .where(eq(emailCampaigns.id, campaignId))
    .returning();

  if (startAsync) {
    setImmediate(() => {
      processCampaignInBackground(campaignId, {
        baseUrl,
        emailSender,
        delayMs,
      }).catch((err) => {
        console.error(`[Campaign Worker] Retry error for ${campaignId}:`, err.message);
      });
    });
  }

  return {
    alreadyRunning: false,
    retriedCount: resetRows.length,
    campaign: updatedCampaign,
  };
}

/**
 * Lists campaign history ordered newest-first with creator email/name.
 */
export async function listCampaigns({ page = 1, limit = 15 } = {}) {
  const offset = (page - 1) * limit;

  const [{ total }] = await db.select({ total: count() }).from(emailCampaigns);
  const totalCount = Number(total) || 0;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  const rows = await db
    .select({
      id: emailCampaigns.id,
      subject: emailCampaigns.subject,
      message: emailCampaigns.message,
      recipientScope: emailCampaigns.recipientScope,
      totalRecipients: emailCampaigns.totalRecipients,
      acceptedCount: emailCampaigns.acceptedCount,
      deliveredCount: emailCampaigns.deliveredCount,
      bouncedCount: emailCampaigns.bouncedCount,
      failedCount: emailCampaigns.failedCount,
      status: emailCampaigns.status,
      createdAt: emailCampaigns.createdAt,
      completedAt: emailCampaigns.completedAt,
      createdByEmail: adminUsers.email,
      createdByName: adminUsers.fullName,
    })
    .from(emailCampaigns)
    .leftJoin(adminUsers, eq(emailCampaigns.createdByAdminId, adminUsers.id))
    .orderBy(desc(emailCampaigns.createdAt))
    .limit(limit)
    .offset(offset);

  return {
    campaigns: rows,
    pagination: {
      page,
      limit,
      total: totalCount,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

/**
 * Returns full details and per-recipient delivery statuses for a single campaign.
 */
export async function getCampaignDetails(campaignId) {
  const rows = await db
    .select({
      id: emailCampaigns.id,
      subject: emailCampaigns.subject,
      message: emailCampaigns.message,
      recipientScope: emailCampaigns.recipientScope,
      totalRecipients: emailCampaigns.totalRecipients,
      acceptedCount: emailCampaigns.acceptedCount,
      deliveredCount: emailCampaigns.deliveredCount,
      bouncedCount: emailCampaigns.bouncedCount,
      failedCount: emailCampaigns.failedCount,
      status: emailCampaigns.status,
      createdAt: emailCampaigns.createdAt,
      completedAt: emailCampaigns.completedAt,
      createdByEmail: adminUsers.email,
      createdByName: adminUsers.fullName,
    })
    .from(emailCampaigns)
    .leftJoin(adminUsers, eq(emailCampaigns.createdByAdminId, adminUsers.id))
    .where(eq(emailCampaigns.id, campaignId))
    .limit(1);

  if (rows.length === 0) {
    return null;
  }

  const recipients = await db
    .select({
      id: emailCampaignRecipients.id,
      subscriberId: emailCampaignRecipients.subscriberId,
      recipientEmail: emailCampaignRecipients.recipientEmail,
      recipientFirstName: emailCampaignRecipients.recipientFirstName,
      providerId: emailCampaignRecipients.providerId,
      status: emailCampaignRecipients.status,
      errorMessage: emailCampaignRecipients.errorMessage,
      attempts: emailCampaignRecipients.attempts,
      sentAt: emailCampaignRecipients.sentAt,
      deliveredAt: emailCampaignRecipients.deliveredAt,
    })
    .from(emailCampaignRecipients)
    .where(eq(emailCampaignRecipients.campaignId, campaignId))
    .orderBy(emailCampaignRecipients.recipientEmail);

  return {
    campaign: rows[0],
    recipients,
  };
}

/**
 * Updates individual recipient & subscriber states from verified Resend webhook events.
 */
export async function handleResendWebhookEvent(event) {
  const eventType = event?.type;
  const emailId = event?.data?.email_id;

  if (!eventType || !emailId) {
    return { processed: false };
  }

  const recipientRows = await db
    .select({
      id: emailCampaignRecipients.id,
      campaignId: emailCampaignRecipients.campaignId,
      subscriberId: emailCampaignRecipients.subscriberId,
      status: emailCampaignRecipients.status,
    })
    .from(emailCampaignRecipients)
    .where(eq(emailCampaignRecipients.providerId, emailId));

  if (recipientRows.length === 0) {
    return { processed: false };
  }

  const affectedCampaignIds = new Set();

  for (const row of recipientRows) {
    if (eventType === 'email.delivered') {
      if (row.status !== 'bounced') {
        await db
          .update(emailCampaignRecipients)
          .set({
            status: 'delivered',
            deliveredAt: new Date(),
          })
          .where(eq(emailCampaignRecipients.id, row.id));
        affectedCampaignIds.add(row.campaignId);
      }
    } else if (eventType === 'email.bounced' || eventType === 'email.complained') {
      await db
        .update(emailCampaignRecipients)
        .set({
          status: 'bounced',
          errorMessage:
            eventType === 'email.complained'
              ? 'Recipient marked email as spam.'
              : 'Email bounced by receiving mail server.',
        })
        .where(eq(emailCampaignRecipients.id, row.id));

      await db
        .update(waitlistSubscribers)
        .set({
          bouncedAt: new Date(),
          ...(eventType === 'email.complained' ? { status: 'unsubscribed' } : {}),
        })
        .where(eq(waitlistSubscribers.id, row.subscriberId));

      affectedCampaignIds.add(row.campaignId);
    }
  }

  for (const campaignId of affectedCampaignIds) {
    await syncCampaignStats(campaignId);
  }

  return { processed: true, updatedCampaigns: affectedCampaignIds.size };
}

/**
 * Resumes any campaigns left queued or sending after a server restart.
 */
export async function resumeInterruptedCampaigns() {
  const pending = await db
    .select({ id: emailCampaigns.id })
    .from(emailCampaigns)
    .where(inArray(emailCampaigns.status, ['queued', 'sending']));

  for (const row of pending) {
    setImmediate(() => {
      processCampaignInBackground(row.id).catch((err) => {
        console.error(`[Campaign Worker] Resume error for ${row.id}:`, err.message);
      });
    });
  }

  return pending.length;
}
