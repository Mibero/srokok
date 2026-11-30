import {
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
