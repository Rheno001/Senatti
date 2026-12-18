import { and, count, desc, eq, ilike, isNull, ne, or, sql } from 'drizzle-orm';
import db from '../config/database.js';
import env from '../config/env.js';
import { emailLogs, waitlistSubscribers } from '../../database/schema/index.js';
import { normalizeEmail } from '../utils/emailValidator.js';
import { sendWaitlistConfirmationEmail, sendWaitlistInvitationEmail } from './email.service.js';
import crypto from 'node:crypto';

/**
 * Escapes SQL LIKE/ILIKE wildcard characters in user-provided search strings.
 */
function escapeLikePattern(value) {
  return value.replace(/[%_\\]/g, '\\$&');
}

/**
 * Registers a new subscriber on the waitlist.
 * Checks for existing email first and prevents duplicates without altering existing consent.
 */
export async function registerSubscriber(
  { firstName, lastName, email, source = 'website', marketingConsent = false },
  { emailSender = sendWaitlistConfirmationEmail } = {}
) {
  const normalizedEmail = normalizeEmail(email);
  const trimmedFirstName = typeof firstName === 'string' ? firstName.trim() : null;
  const trimmedLastName = typeof lastName === 'string' ? lastName.trim() : null;

  let created;
  try {
    const existing = await db
      .select({ id: waitlistSubscribers.id })
      .from(waitlistSubscribers)
      .where(eq(waitlistSubscribers.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return {
        alreadyRegistered: true,
        subscriber: null,
        emailSent: false,
      };
    }

    const hasConsent = marketingConsent === true;
    const now = new Date();

    [created] = await db
      .insert(waitlistSubscribers)
      .values({
        firstName: trimmedFirstName,
        lastName: trimmedLastName,
        email: normalizedEmail,
        status: 'pending',
        source,
        marketingConsent: hasConsent,
        consentAt: hasConsent ? now : null,
      })
      .returning({
        id: waitlistSubscribers.id,
        firstName: waitlistSubscribers.firstName,
        lastName: waitlistSubscribers.lastName,
        email: waitlistSubscribers.email,
        status: waitlistSubscribers.status,
        source: waitlistSubscribers.source,
        marketingConsent: waitlistSubscribers.marketingConsent,
        consentAt: waitlistSubscribers.consentAt,
        createdAt: waitlistSubscribers.createdAt,
      });
  } catch (error) {
    // Handle concurrent duplicate insert race condition safely
    if (error?.code === '23505') {
      return {
        alreadyRegistered: true,
        subscriber: null,
        emailSent: false,
      };
    }

    const sanitizedError = new Error('Unable to process waitlist registration at this time.');
    sanitizedError.statusCode = 500;
    throw sanitizedError;
  }

  // Subscriber is persisted; create email log, send confirmation, and update log.
  // Any email provider or logging error must not roll back or fail the registration.
  let emailSent = false;
  let emailLogId = null;

  try {
    const [logEntry] = await db
      .insert(emailLogs)
      .values({
        subscriberId: created.id,
        recipient: created.email,
        emailType: 'waitlist_confirmation',
        status: 'pending',
      })
      .returning({ id: emailLogs.id });

    emailLogId = logEntry?.id || null;
  } catch {
    // Proceed to attempt email delivery even if initial log insert fails
  }

  const emailResult = await emailSender({ to: created.email, firstName: created.firstName });
  emailSent = Boolean(emailResult?.success);

  if (emailLogId) {
    try {
      await db
        .update(emailLogs)
        .set({
          status: emailSent ? 'sent' : 'failed',
          providerId: emailResult?.providerId || null,
          sentAt: emailSent ? new Date() : null,
        })
        .where(eq(emailLogs.id, emailLogId));
    } catch {
      // Do not fail registration if updating email log fails
    }
  }

  return {
    alreadyRegistered: false,
    subscriber: created,
    emailSent,
  };
}

/**
 * Lists waitlist subscribers with pagination, name/email search, and optional status filtering.
 * Intended strictly for authenticated admin access; exposes only required dashboard fields.
 */
export async function listSubscribers({
  page = 1,
  limit = 20,
  search,
  status,
  eligibleOnly = false,
} = {}) {
  const conditions = [];

  if (search) {
    const escaped = escapeLikePattern(search.trim());
    const pattern = `%${escaped}%`;
    conditions.push(
      or(
        ilike(waitlistSubscribers.email, pattern),
        ilike(waitlistSubscribers.firstName, pattern),
        ilike(waitlistSubscribers.lastName, pattern),
        sql`concat_ws(' ', ${waitlistSubscribers.firstName}, ${waitlistSubscribers.lastName}) ILIKE ${pattern}`
      )
    );
  }

  if (status) {
    conditions.push(eq(waitlistSubscribers.status, status));
  }

  if (eligibleOnly) {
    conditions.push(ne(waitlistSubscribers.status, 'unsubscribed'));
    conditions.push(isNull(waitlistSubscribers.bouncedAt));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (page - 1) * limit;

  try {
    const [{ totalSignups }] = await db
      .select({ totalSignups: count() })
      .from(waitlistSubscribers);

    const [{ eligibleSignups }] = await db
      .select({ eligibleSignups: count() })
      .from(waitlistSubscribers)
      .where(
        and(
          ne(waitlistSubscribers.status, 'unsubscribed'),
          isNull(waitlistSubscribers.bouncedAt)
        )
      );

    const [{ total }] = await db
      .select({ total: count() })
      .from(waitlistSubscribers)
      .where(whereClause);

    const totalCount = Number(total) || 0;
    const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

    const rows = await db
      .select({
        id: waitlistSubscribers.id,
        firstName: waitlistSubscribers.firstName,
        lastName: waitlistSubscribers.lastName,
        email: waitlistSubscribers.email,
        status: waitlistSubscribers.status,
        bouncedAt: waitlistSubscribers.bouncedAt,
        createdAt: waitlistSubscribers.createdAt,
        convertedAt: waitlistSubscribers.convertedAt,
        inviteExpiresAt: waitlistSubscribers.inviteExpiresAt,
      })
      .from(waitlistSubscribers)
      .where(whereClause)
      .orderBy(desc(waitlistSubscribers.createdAt))
      .limit(limit)
      .offset(offset);

    const subscribers = rows.map((row) => ({
      id: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      status: row.status,
      isEligible: row.status !== 'unsubscribed' && !row.bouncedAt,
      createdAt: row.createdAt,
      convertedAt: row.convertedAt,
      inviteExpiresAt: row.inviteExpiresAt,
    }));

    return {
      totalSignups: Number(totalSignups) || 0,
      eligibleSignups: Number(eligibleSignups) || 0,
      subscribers,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  } catch {
    const sanitizedError = new Error('Unable to retrieve waitlist subscribers at this time.');
    sanitizedError.statusCode = 500;
    throw sanitizedError;
  }
}

/**
 * Issues a waitlist invitation to an eligible subscriber, generating a random token and expiry.
 * The token is stored as a SHA-256 hash, and the invitation email is sent to the subscriber.
 */
export async function issueWaitlistInvitation(subscriberId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const result = await db.transaction(async (tx) => {
    const [subscriber] = await tx
      .select()
      .from(waitlistSubscribers)
      .where(eq(waitlistSubscribers.id, subscriberId))
      .for('update');
    if (!subscriber || subscriber.status === 'unsubscribed' || subscriber.bouncedAt || subscriber.convertedAt) {
      const error = new Error('Waitlist subscriber is not eligible for an invitation.');
      error.statusCode = subscriber ? 409 : 404;
      throw error;
    }
    const [updated] = await tx
      .update(waitlistSubscribers)
      .set({ inviteTokenHash: tokenHash, inviteExpiresAt: expiresAt })
      .where(eq(waitlistSubscribers.id, subscriberId))
      .returning({ id: waitlistSubscribers.id, email: waitlistSubscribers.email, firstName: waitlistSubscribers.firstName });
    return updated;
  });
  const base = env.FRONTEND_URL.replace(/\/+$/, '');
  const mountPath = env.SHOP_BASE_PATH === '/' ? '' : `/${env.SHOP_BASE_PATH.split('/').filter(Boolean).join('/')}`;
  const inviteUrl = `${base}${mountPath}/signup?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(result.email)}`;
  const emailResult = await sendWaitlistInvitationEmail({ to: result.email, firstName: result.firstName, inviteUrl });
  return { subscriber: result, expiresAt, emailSent: Boolean(emailResult.success), inviteUrl };
}
