import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { adminUsers } from './adminUsers.js';
import { waitlistSubscribers } from './waitlist.js';

export const emailCampaigns = pgTable(
  'email_campaigns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    recipientScope: text('recipient_scope', {
      enum: ['all', 'selected', 'individual'],
    }).notNull(),
    idempotencyKey: text('idempotency_key').unique(),
    totalRecipients: integer('total_recipients').notNull().default(0),
    acceptedCount: integer('accepted_count').notNull().default(0),
    deliveredCount: integer('delivered_count').notNull().default(0),
    bouncedCount: integer('bounced_count').notNull().default(0),
    failedCount: integer('failed_count').notNull().default(0),
    status: text('status', {
      enum: ['queued', 'sending', 'completed', 'partial', 'failed'],
    })
      .notNull()
      .default('queued'),
    createdByAdminId: uuid('created_by_admin_id')
      .notNull()
      .references(() => adminUsers.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    index('email_campaigns_created_at_idx').on(table.createdAt),
    index('email_campaigns_status_idx').on(table.status),
  ]
);

export const emailCampaignRecipients = pgTable(
  'email_campaign_recipients',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => emailCampaigns.id, { onDelete: 'cascade' }),
    subscriberId: uuid('subscriber_id')
      .notNull()
      .references(() => waitlistSubscribers.id),
    recipientEmail: text('recipient_email').notNull(),
    recipientFirstName: text('recipient_first_name'),
    providerId: text('provider_id'),
    status: text('status', {
      enum: ['pending', 'accepted', 'delivered', 'bounced', 'failed'],
    })
      .notNull()
      .default('pending'),
    errorMessage: text('error_message'),
    attempts: integer('attempts').notNull().default(0),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('email_campaign_recipients_campaign_subscriber_idx').on(
      table.campaignId,
      table.subscriberId
    ),
    index('email_campaign_recipients_campaign_status_idx').on(
      table.campaignId,
      table.status
    ),
    index('email_campaign_recipients_provider_id_idx').on(table.providerId),
  ]
);
