ALTER TABLE "voucher_ledger_entries" ALTER COLUMN "created_by_admin_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vouchers" ALTER COLUMN "created_by_admin_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "voucher_ledger_entries" ADD COLUMN "customer_id" uuid;--> statement-breakpoint
ALTER TABLE "voucher_ledger_entries" ADD COLUMN "order_id" uuid;--> statement-breakpoint
ALTER TABLE "voucher_ledger_entries" ADD CONSTRAINT "voucher_ledger_entries_actor_present" CHECK ("voucher_ledger_entries"."created_by_admin_id" IS NOT NULL OR "voucher_ledger_entries"."customer_id" IS NOT NULL);