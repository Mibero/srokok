import { describe, expect, it } from "vitest";
import {
  planKits,
  type KitInventoryItem,
  type KitRequirement,
  type KitTemplate,
} from "../src/lib/kits/composer";

const now = new Date("2026-11-30T12:00:00Z");

const template: KitTemplate = {
  id: "t1",
  name: "Семейный набор",
  householdType: "family",
  excludedCategories: [],
};

function requirement(
  overrides: Partial<KitRequirement> = {}
): KitRequirement {
  return {
    category: "grains",
    minQuantity: 1,
    maxQuantity: null,
    required: true,
    priority: 0,
    ...overrides,
  };
}

function item(overrides: Partial<KitInventoryItem> = {}): KitInventoryItem {
  return {
    id: "i1",
    productName: "Гречка",
    category: "grains",
    quantity: 5,
    unit: "pcs",
    expirationDate: new Date("2026-12-20T00:00:00Z"),
    status: "received",
    estimatedPrice: 80,
    ...overrides,
  };
}

describe("planKits", () => {
  it("assembles one kit covering all required categories", () => {
    const plan = planKits(
      [item(), item({ id: "i2", productName: "Макароны", category: "pasta" })],
      template,
      [
        requirement({ category: "grains" }),
        requirement({ category: "pasta" }),
      ],
      now,
      1
    );

    expect(plan.summary.plannedKitsCount).toBe(1);
    expect(plan.summary.totalUnitsUsed).toBe(2);
    expect(plan.shortages).toEqual([]);
    expect(plan.plannedKits[0]?.items).toHaveLength(2);
    expect(plan.plannedKits[0]?.estimatedPrice).toBe(160);
  });

  it("assembles multiple kits until stock runs out", () => {
    const plan = planKits(
      [item({ quantity: 3 })],
      template,
      [requirement({ minQuantity: 2 })],
      now
    );

    expect(plan.summary.plannedKitsCount).toBe(1);
    expect(plan.plannedKits[0]?.items[0]?.quantity).toBe(2);
    expect(plan.shortages).toEqual([
      {
        category: "grains",
        required: true,
        missingQuantity: 1,
        reason: "insufficient_quantity",
      },
    ]);
  });

  it("picks the closest expiration first", () => {
    const soon = item({
      id: "soon",
      expirationDate: new Date("2026-12-02T00:00:00Z"),
    });
    const later = item({ id: "later" });
    const plan = planKits(
      [later, soon],
      template,
      [requirement({ minQuantity: 1 })],
      now
    );

    expect(plan.plannedKits[0]?.items[0]?.inventoryItemId).toBe("soon");
    expect(plan.expiringSoon[0]?.inventoryItemId).toBe("soon");
  });

  it("never uses expired items", () => {
    const expired = item({
      id: "expired",
      quantity: 10,
      expirationDate: new Date("2026-11-29T00:00:00Z"),
    });
    const plan = planKits(
      [expired],
      template,
      [requirement({ minQuantity: 1 })],
      now
    );

    expect(plan.summary.plannedKitsCount).toBe(0);
    expect(plan.shortages).toEqual([
      {
        category: "grains",
        required: true,
        missingQuantity: 1,
        reason: "no_usable_items",
      },
    ]);
    expect(plan.expiringSoon).toEqual([]);
  });

  it("reports a shortage for a missing required category", () => {
    const plan = planKits(
      [item()],
      template,
      [
        requirement({ category: "grains" }),
        requirement({ category: "canned", minQuantity: 2 }),
      ],
      now
    );

    expect(plan.summary.plannedKitsCount).toBe(0);
    expect(plan.shortages).toEqual([
      {
        category: "canned",
        required: true,
        missingQuantity: 2,
        reason: "no_usable_items",
      },
    ]);
  });

  it("assembles a kit without an optional category", () => {
    const plan = planKits(
      [item()],
      template,
      [
        requirement({ category: "grains" }),
        requirement({ category: "canned", required: false }),
      ],
      now,
      1
    );

    expect(plan.summary.plannedKitsCount).toBe(1);
    expect(plan.plannedKits[0]?.items).toHaveLength(1);
    expect(plan.shortages).toEqual([
      {
        category: "canned",
        required: false,
        missingQuantity: 1,
        reason: "no_usable_items",
      },
    ]);
  });

  it("never takes more than the available quantity", () => {
    const scarce = item({ id: "scarce", quantity: 1 });
    const filler = item({ id: "filler", productName: "Печенье", category: "sweets" });
    const plan = planKits(
      [scarce, filler],
      template,
      [
        requirement({ category: "grains", minQuantity: 4 }),
        requirement({ category: "sweets", minQuantity: 1 }),
      ],
      now
    );

    expect(plan.summary.plannedKitsCount).toBe(0);
    const grainsUsed = plan.plannedKits
      .flatMap((kit) => kit.items)
      .filter((kitItem) => kitItem.category === "grains")
      .reduce((sum, kitItem) => sum + kitItem.quantity, 0);
    expect(grainsUsed).toBe(0);
  });

  it("is deterministic for identical input", () => {
    const items = [
      item({ id: "a", productName: "Б", quantity: 1, expirationDate: new Date("2026-12-05T00:00:00Z") }),
      item({ id: "b", productName: "А", quantity: 1, expirationDate: new Date("2026-12-05T00:00:00Z") }),
      item({ id: "c", productName: "А", quantity: 1, expirationDate: new Date("2026-12-05T00:00:00Z") }),
    ];
    const first = planKits(items, template, [requirement({ minQuantity: 2 })], now);
    const second = planKits(items, template, [requirement({ minQuantity: 2 })], now);

    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(first.plannedKits[0]?.items.map((kitItem) => kitItem.inventoryItemId)).toEqual([
      "b",
      "c",
    ]);
  });
});

describe("minimum remaining shelf life", () => {
  it("excludes items expiring today from kits", () => {
    const expiringToday = item({
      id: "today",
      productName: "Печенье",
      category: "sweets",
      expirationDate: new Date("2026-11-30T23:00:00Z"),
      quantity: 10,
    });
    const tomorrow = item({
      id: "tomorrow",
      productName: "Вафли",
      category: "sweets",
      expirationDate: new Date("2026-12-01T12:00:00Z"),
      quantity: 5,
    });
    const plan = planKits(
      [expiringToday, tomorrow],
      template,
      [requirement({ category: "sweets", minQuantity: 1 })],
      now
    );
    expect(plan.plannedKits).toHaveLength(5);
    expect(plan.plannedKits[0].items[0].productName).toBe("Вафли");
  });
});

describe("FEFO zero-quantity positions", () => {
  it("moves to the next canned item instead of emitting a zero line", () => {
    const firstCan = item({ id: "can-1", productName: "Фасоль", category: "canned", quantity: 1, expirationDate: new Date("2026-12-01T12:00:00Z") });
    const secondCan = item({ id: "can-2", productName: "Томаты", category: "canned", quantity: 1, expirationDate: new Date("2026-12-05T12:00:00Z") });
    const grains = item({ id: "grain", productName: "Крупа", category: "grains", quantity: 2, expirationDate: new Date("2026-12-20T12:00:00Z") });
    const plan = planKits(
      [grains, firstCan, secondCan],
      template,
      [requirement({ category: "grains" }), requirement({ category: "canned", minQuantity: 1 })],
      now,
      2
    );
    expect(plan.summary.plannedKitsCount).toBe(2);
    expect(plan.plannedKits.every((kit) => kit.items.every((line) => line.quantity > 0))).toBe(true);
    expect(plan.plannedKits[1].items.find((line) => line.category === "canned")?.productName).toBe("Томаты");
  });
});
