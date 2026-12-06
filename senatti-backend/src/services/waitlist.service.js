import { and, count, desc, eq, ilike, isNull, ne, or, sql } from 'drizzle-orm';
import db from '../config/database.js';
import { emailLogs, waitlistSubscribers } from '../../database/schema/index.js';
import { normalizeEmail } from '../utils/emailValidator.js';
import { sendWaitlistConfirmationEmail } from './email.service.js';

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
