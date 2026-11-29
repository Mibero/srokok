ALTER TYPE "public"."transfer_status" ADD VALUE 'disputed';--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "idempotency_key" text NOT NULL DEFAULT '';
UPDATE "transfers" SET "idempotency_key" = 'legacy-' || id::text WHERE "idempotency_key" = '';
ALTER TABLE "transfers" ALTER COLUMN "idempotency_key" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "transfers_idempotency_key_idx" ON "transfers" USING btree ("idempotency_key");--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_version_check" CHECK ("transfers"."version" > 0);