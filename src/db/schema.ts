import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { Thresholds } from "../lib/expiry/engine";
import {
  fundInventoryStatuses,
  kitHouseholdTypes,
  kitStatuses,
} from "../lib/kits/domain";

export const batchStatusEnum = pgEnum("batch_status", [
  "active",
  "reserved",
  "donated",
  "disposed",
  "quarantined",
]);

export const transferStatusEnum = pgEnum("transfer_status", [
  "requested",
  "confirmed",
  "completed",
  "disputed",
  "cancelled",
  "rejected",
]);

export const userRoleEnum = pgEnum("user_role", [
  "manager",
  "analyst",
  "charity",
]);

export const fundInventoryStatusEnum = pgEnum(
  "fund_inventory_status",
  fundInventoryStatuses,
);

export const kitStatusEnum = pgEnum("kit_status", kitStatuses);

export const kitHouseholdTypeEnum = pgEnum(
  "kit_household_type",
  kitHouseholdTypes,
);

export const stores = pgTable("stores", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  timezone: text("timezone").notNull().default("Europe/Moscow"),
  categoryThresholds: jsonb("category_thresholds")
    .$type<Record<string, Partial<Thresholds>>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    barcode: text("barcode"),
    unit: text("unit").notNull().default("pcs"),
    basePrice: numeric("base_price", { precision: 10, scale: 2 }).notNull(),
    storageConditions: text("storage_conditions").notNull(),
    shelfLifeDays: integer("shelf_life_days").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("products_category_idx").on(table.category),
    uniqueIndex("products_barcode_idx").on(table.barcode),
    check(
      "products_shelf_life_check",
      sql`${table.shelfLifeDays} > 0`,
    ),
  ],
);

export const batches = pgTable(
  "batches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storeId: uuid("store_id")
      .notNull()
      .references(() => stores.id),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    status: batchStatusEnum("status").notNull().default("active"),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("batches_expires_at_idx").on(table.expiresAt),
    index("batches_store_id_idx").on(table.storeId),
    index("batches_status_idx").on(table.status),
    check("batches_quantity_check", sql`${table.quantity} >= 0`),
    check(
      "batches_expires_after_created_check",
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);

export const charities = pgTable("charities", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  contact: text("contact").notNull(),
  acceptedCategories: jsonb("accepted_categories")
    .$type<string[]>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const transfers = pgTable(
  "transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id),
    charityId: uuid("charity_id")
      .notNull()
      .references(() => charities.id),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    transferredAt: timestamp("transferred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    status: transferStatusEnum("status").notNull().default("requested"),
    idempotencyKey: text("idempotency_key").notNull(),
    requestFingerprint: text("request_fingerprint").notNull().default(""),
    version: integer("version").notNull().default(1),
    confirmedByUserId: uuid("confirmed_by_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("transfers_batch_id_idx").on(table.batchId),
    index("transfers_charity_id_idx").on(table.charityId),
    index("transfers_status_idx").on(table.status),
    uniqueIndex("transfers_idempotency_key_idx").on(table.idempotencyKey),
    check("transfers_quantity_check", sql`${table.quantity} > 0`),
    check("transfers_version_check", sql`${table.version} > 0`),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    role: userRoleEnum("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
);

export const appMeta = pgTable("app_meta", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const fundInventoryItems = pgTable(
  "fund_inventory_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productName: text("product_name").notNull(),
    category: text("category").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    unit: text("unit").notNull().default("pcs"),
    expirationDate: timestamp("expiration_date", { withTimezone: true })
      .notNull(),
    sourceTransferId: uuid("source_transfer_id").references(() => transfers.id),
    status: fundInventoryStatusEnum("status").notNull().default("received"),
    estimatedPrice: numeric("estimated_price", { precision: 10, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("fund_inventory_items_category_idx").on(table.category),
    index("fund_inventory_items_status_idx").on(table.status),
    index("fund_inventory_items_expiration_date_idx").on(table.expirationDate),
    index("fund_inventory_items_source_transfer_idx").on(table.sourceTransferId),
    check(
      "fund_inventory_items_quantity_check",
      sql`${table.quantity} > 0`,
    ),
    check(
      "fund_inventory_items_estimated_price_check",
      sql`${table.estimatedPrice} is null or ${table.estimatedPrice} >= 0`,
    ),
  ],
);

export const kitTemplates = pgTable(
  "kit_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    householdType: kitHouseholdTypeEnum("household_type").notNull(),
    excludedCategories: jsonb("excluded_categories")
      .$type<string[]>()
      .notNull()
      .default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("kit_templates_household_type_idx").on(table.householdType),
    index("kit_templates_is_active_idx").on(table.isActive),
  ],
);

export const kitTemplateRequirements = pgTable(
  "kit_template_requirements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => kitTemplates.id),
    category: text("category").notNull(),
    minQuantity: numeric("min_quantity", { precision: 12, scale: 3 }).notNull(),
    maxQuantity: numeric("max_quantity", { precision: 12, scale: 3 }),
    required: boolean("required").notNull().default(true),
    priority: integer("priority").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("kit_template_requirements_template_id_idx").on(table.templateId),
    index("kit_template_requirements_category_idx").on(table.category),
    check(
      "kit_template_requirements_min_quantity_check",
      sql`${table.minQuantity} > 0`,
    ),
    check(
      "kit_template_requirements_max_quantity_check",
      sql`${table.maxQuantity} is null or ${table.maxQuantity} > 0`,
    ),
    check(
      "kit_template_requirements_quantity_range_check",
      sql`${table.maxQuantity} is null or ${table.minQuantity} <= ${table.maxQuantity}`,
    ),
  ],
);

export const kits = pgTable(
  "kits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateId: uuid("template_id").references(() => kitTemplates.id),
    status: kitStatusEnum("status").notNull().default("planned"),
    recipientLabel: text("recipient_label").notNull(),
    totalEstimatedPrice: numeric("total_estimated_price", {
      precision: 10,
      scale: 2,
    }),
    assembledAt: timestamp("assembled_at", { withTimezone: true }),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("kits_template_id_idx").on(table.templateId),
    index("kits_status_idx").on(table.status),
    check(
      "kits_total_estimated_price_check",
      sql`${table.totalEstimatedPrice} is null or ${table.totalEstimatedPrice} >= 0`,
    ),
    check(
      "kits_issued_after_assembled_check",
      sql`${table.issuedAt} is null or ${table.assembledAt} is null or ${table.issuedAt} >= ${table.assembledAt}`,
    ),
  ],
);

export const kitItems = pgTable(
  "kit_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kitId: uuid("kit_id")
      .notNull()
      .references(() => kits.id),
    inventoryItemId: uuid("inventory_item_id")
      .notNull()
      .references(() => fundInventoryItems.id),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("kit_items_kit_id_idx").on(table.kitId),
    index("kit_items_inventory_item_id_idx").on(table.inventoryItemId),
    check("kit_items_quantity_check", sql`${table.quantity} > 0`),
  ],
);
