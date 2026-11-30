CREATE TYPE "public"."fund_inventory_status" AS ENUM('received', 'allocated', 'issued', 'written_off');--> statement-breakpoint
CREATE TYPE "public"."kit_household_type" AS ENUM('single', 'family', 'elderly', 'child', 'no_cooking');--> statement-breakpoint
CREATE TYPE "public"."kit_status" AS ENUM('planned', 'assembling', 'assembled', 'issued', 'cancelled');--> statement-breakpoint
CREATE TABLE "fund_inventory_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_name" text NOT NULL,
	"category" text NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"unit" text DEFAULT 'pcs' NOT NULL,
	"expiration_date" timestamp with time zone NOT NULL,
	"source_transfer_id" uuid,
	"status" "fund_inventory_status" DEFAULT 'received' NOT NULL,
	"estimated_price" numeric(10, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fund_inventory_items_quantity_check" CHECK ("fund_inventory_items"."quantity" > 0),
	CONSTRAINT "fund_inventory_items_estimated_price_check" CHECK ("fund_inventory_items"."estimated_price" is null or "fund_inventory_items"."estimated_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "kit_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kit_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kit_items_quantity_check" CHECK ("kit_items"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "kit_template_requirements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid NOT NULL,
	"category" text NOT NULL,
	"min_quantity" numeric(12, 3) NOT NULL,
	"max_quantity" numeric(12, 3),
	"required" boolean DEFAULT true NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kit_template_requirements_min_quantity_check" CHECK ("kit_template_requirements"."min_quantity" > 0),
	CONSTRAINT "kit_template_requirements_max_quantity_check" CHECK ("kit_template_requirements"."max_quantity" is null or "kit_template_requirements"."max_quantity" > 0),
	CONSTRAINT "kit_template_requirements_quantity_range_check" CHECK ("kit_template_requirements"."max_quantity" is null or "kit_template_requirements"."min_quantity" <= "kit_template_requirements"."max_quantity")
);
--> statement-breakpoint
CREATE TABLE "kit_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"household_type" "kit_household_type" NOT NULL,
	"excluded_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid,
	"status" "kit_status" DEFAULT 'planned' NOT NULL,
	"recipient_label" text NOT NULL,
	"total_estimated_price" numeric(10, 2),
	"assembled_at" timestamp with time zone,
	"issued_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kits_total_estimated_price_check" CHECK ("kits"."total_estimated_price" is null or "kits"."total_estimated_price" >= 0),
	CONSTRAINT "kits_issued_after_assembled_check" CHECK ("kits"."issued_at" is null or "kits"."assembled_at" is null or "kits"."issued_at" >= "kits"."assembled_at")
);
--> statement-breakpoint
ALTER TABLE "fund_inventory_items" ADD CONSTRAINT "fund_inventory_items_source_transfer_id_transfers_id_fk" FOREIGN KEY ("source_transfer_id") REFERENCES "public"."transfers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_items" ADD CONSTRAINT "kit_items_kit_id_kits_id_fk" FOREIGN KEY ("kit_id") REFERENCES "public"."kits"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_items" ADD CONSTRAINT "kit_items_inventory_item_id_fund_inventory_items_id_fk" FOREIGN KEY ("inventory_item_id") REFERENCES "public"."fund_inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_template_requirements" ADD CONSTRAINT "kit_template_requirements_template_id_kit_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."kit_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kits" ADD CONSTRAINT "kits_template_id_kit_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."kit_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fund_inventory_items_category_idx" ON "fund_inventory_items" USING btree ("category");--> statement-breakpoint
CREATE INDEX "fund_inventory_items_status_idx" ON "fund_inventory_items" USING btree ("status");--> statement-breakpoint
CREATE INDEX "fund_inventory_items_expiration_date_idx" ON "fund_inventory_items" USING btree ("expiration_date");--> statement-breakpoint
CREATE INDEX "fund_inventory_items_source_transfer_idx" ON "fund_inventory_items" USING btree ("source_transfer_id");--> statement-breakpoint
CREATE INDEX "kit_items_kit_id_idx" ON "kit_items" USING btree ("kit_id");--> statement-breakpoint
CREATE INDEX "kit_items_inventory_item_id_idx" ON "kit_items" USING btree ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "kit_template_requirements_template_id_idx" ON "kit_template_requirements" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "kit_template_requirements_category_idx" ON "kit_template_requirements" USING btree ("category");--> statement-breakpoint
CREATE INDEX "kit_templates_household_type_idx" ON "kit_templates" USING btree ("household_type");--> statement-breakpoint
CREATE INDEX "kit_templates_is_active_idx" ON "kit_templates" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "kits_template_id_idx" ON "kits" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "kits_status_idx" ON "kits" USING btree ("status");