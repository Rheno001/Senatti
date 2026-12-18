ALTER TABLE "voucher_ledger_entries" DROP CONSTRAINT "voucher_ledger_entries_actor_present";--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "customer_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "customer_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "is_test" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "guest_email" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "guest_token_hash" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "is_test" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "waitlist_subscribers" ADD COLUMN "invite_token_hash" text;--> statement-breakpoint
ALTER TABLE "waitlist_subscribers" ADD COLUMN "invite_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "waitlist_subscribers" ADD COLUMN "converted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "voucher_ledger_entries" ADD COLUMN "guest_email" text;--> statement-breakpoint
CREATE INDEX "orders_guest_token_hash_idx" ON "orders" USING btree ("guest_token_hash");--> statement-breakpoint
ALTER TABLE "voucher_ledger_entries" ADD CONSTRAINT "voucher_ledger_entries_actor_present" CHECK ("voucher_ledger_entries"."created_by_admin_id" IS NOT NULL OR "voucher_ledger_entries"."customer_id" IS NOT NULL OR "voucher_ledger_entries"."guest_email" IS NOT NULL);