CREATE TABLE "voucher_ledger_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"voucher_id" uuid NOT NULL,
	"entry_type" text NOT NULL,
	"amount_minor" integer NOT NULL,
	"external_reference" text,
	"idempotency_key" text NOT NULL,
	"note" text,
	"created_by_admin_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voucher_ledger_entries_amount_sign_valid" CHECK (("voucher_ledger_entries"."entry_type" = 'issuance' AND "voucher_ledger_entries"."amount_minor" > 0)
        OR ("voucher_ledger_entries"."entry_type" = 'redemption' AND "voucher_ledger_entries"."amount_minor" < 0)
        OR ("voucher_ledger_entries"."entry_type" = 'revocation' AND "voucher_ledger_entries"."amount_minor" = 0))
);
--> statement-breakpoint
CREATE TABLE "vouchers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code_hash" text NOT NULL,
	"code_last_four" text NOT NULL,
	"initial_amount_minor" integer NOT NULL,
	"remaining_amount_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"recipient_email" text,
	"note" text,
	"issuance_idempotency_key" text NOT NULL,
	"expires_at" timestamp with time zone,
	"redeemed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_by_admin_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vouchers_code_hash_unique" UNIQUE("code_hash"),
	CONSTRAINT "vouchers_issuance_idempotency_key_unique" UNIQUE("issuance_idempotency_key"),
	CONSTRAINT "vouchers_initial_amount_positive" CHECK ("vouchers"."initial_amount_minor" > 0),
	CONSTRAINT "vouchers_remaining_amount_valid" CHECK ("vouchers"."remaining_amount_minor" >= 0 AND "vouchers"."remaining_amount_minor" <= "vouchers"."initial_amount_minor"),
	CONSTRAINT "vouchers_currency_code_valid" CHECK (char_length("vouchers"."currency") = 3),
	CONSTRAINT "vouchers_code_last_four_valid" CHECK (char_length("vouchers"."code_last_four") = 4),
	CONSTRAINT "vouchers_status_valid" CHECK ("vouchers"."status" IN ('active', 'redeemed', 'revoked', 'expired'))
);
--> statement-breakpoint
ALTER TABLE "voucher_ledger_entries" ADD CONSTRAINT "voucher_ledger_entries_voucher_id_vouchers_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."vouchers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voucher_ledger_entries" ADD CONSTRAINT "voucher_ledger_entries_created_by_admin_id_admin_users_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_created_by_admin_id_admin_users_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "voucher_ledger_entries_voucher_idempotency_idx" ON "voucher_ledger_entries" USING btree ("voucher_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "voucher_ledger_entries_voucher_created_at_idx" ON "voucher_ledger_entries" USING btree ("voucher_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "voucher_ledger_entries_external_reference_idx" ON "voucher_ledger_entries" USING btree ("voucher_id","external_reference");--> statement-breakpoint
CREATE INDEX "vouchers_status_created_at_idx" ON "vouchers" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "vouchers_recipient_email_idx" ON "vouchers" USING btree ("recipient_email");