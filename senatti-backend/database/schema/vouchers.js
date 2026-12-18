import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { adminUsers } from './adminUsers.js';

/**
 * Voucher codes are never stored in plaintext. `codeHash` is an HMAC digest and
 * `codeLastFour` is the only identifying code fragment exposed after issuance.
 */
export const vouchers = pgTable(
  'vouchers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    codeHash: text('code_hash').notNull().unique(),
    codeLastFour: text('code_last_four').notNull(),
    initialAmountMinor: integer('initial_amount_minor').notNull(),
    remainingAmountMinor: integer('remaining_amount_minor').notNull(),
    currency: text('currency').notNull(),
    status: text('status', {
      enum: ['active', 'redeemed', 'revoked', 'expired'],
    })
      .notNull()
      .default('active'),
    recipientEmail: text('recipient_email'),
    note: text('note'),
    issuanceIdempotencyKey: text('issuance_idempotency_key').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdByAdminId: uuid('created_by_admin_id')
      .notNull()
      .references(() => adminUsers.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('vouchers_initial_amount_positive', sql`${table.initialAmountMinor} > 0`),
    check(
      'vouchers_remaining_amount_valid',
      sql`${table.remainingAmountMinor} >= 0 AND ${table.remainingAmountMinor} <= ${table.initialAmountMinor}`
    ),
    check('vouchers_currency_code_valid', sql`char_length(${table.currency}) = 3`),
    check('vouchers_code_last_four_valid', sql`char_length(${table.codeLastFour}) = 4`),
    check(
      'vouchers_status_valid',
      sql`${table.status} IN ('active', 'redeemed', 'revoked', 'expired')`
    ),
    index('vouchers_status_created_at_idx').on(table.status, table.createdAt),
    index('vouchers_recipient_email_idx').on(table.recipientEmail),
  ]
);

/**
 * Immutable monetary audit trail. Issuance entries are positive; redemption
 * entries are negative. Voucher balances are a materialized value maintained in
 * the same transaction as the corresponding ledger write.
 */
export const voucherLedgerEntries = pgTable(
  'voucher_ledger_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    voucherId: uuid('voucher_id')
      .notNull()
      .references(() => vouchers.id),
    entryType: text('entry_type', { enum: ['issuance', 'redemption', 'revocation'] }).notNull(),
    amountMinor: integer('amount_minor').notNull(),
    externalReference: text('external_reference'),
    idempotencyKey: text('idempotency_key').notNull(),
    note: text('note'),
    createdByAdminId: uuid('created_by_admin_id').references(() => adminUsers.id),
    customerId: uuid('customer_id'),
    guestEmail: text('guest_email'),
    orderId: uuid('order_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'voucher_ledger_entries_amount_sign_valid',
      sql`(${table.entryType} = 'issuance' AND ${table.amountMinor} > 0)
        OR (${table.entryType} = 'redemption' AND ${table.amountMinor} < 0)
        OR (${table.entryType} = 'revocation' AND ${table.amountMinor} = 0)`
    ),
    check('voucher_ledger_entries_actor_present', sql`${table.createdByAdminId} IS NOT NULL OR ${table.customerId} IS NOT NULL OR ${table.guestEmail} IS NOT NULL`),
    uniqueIndex('voucher_ledger_entries_voucher_idempotency_idx').on(
      table.voucherId,
      table.idempotencyKey
    ),
    index('voucher_ledger_entries_voucher_created_at_idx').on(table.voucherId, table.createdAt),
    uniqueIndex('voucher_ledger_entries_external_reference_idx').on(
      table.voucherId,
      table.externalReference
    ),
  ]
);
