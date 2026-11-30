import { pgTable, uuid, text, timestamp, index } from 'drizzle-orm/pg-core';
import { waitlistSubscribers } from './waitlist.js';

export const emailLogs = pgTable(
  'email_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subscriberId: uuid('subscriber_id')
      .notNull()
      .references(() => waitlistSubscribers.id),
    recipient: text('recipient').notNull(),
    emailType: text('email_type').notNull(),
    providerId: text('provider_id'),
    status: text('status', { enum: ['pending', 'sent', 'failed'] })
      .notNull()
      .default('pending'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('email_logs_subscriber_id_idx').on(table.subscriberId),
    index('email_logs_email_type_idx').on(table.emailType),
  ]
);
