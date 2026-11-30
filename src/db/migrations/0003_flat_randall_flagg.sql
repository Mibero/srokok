ALTER TYPE "public"."transfer_status" ADD VALUE 'cancelled';--> statement-breakpoint
ALTER TYPE "public"."transfer_status" ADD VALUE 'rejected';--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "request_fingerprint" text DEFAULT '' NOT NULL;