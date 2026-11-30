import { describe, expect, it } from "vitest";
import { calculateTemplateCapacity } from "../src/lib/kits/capacity";
import type { KitInventoryItem, KitRequirement, KitTemplate } from "../src/lib/kits/composer";

const seededAt = new Date("2026-11-30T12:00:00Z");

const singleTemplate: KitTemplate = {
  id: "t-single",
  name: "Один человек на 3 дня",
  householdType: "single",
  excludedCategories: [],
};

const singleRequirements: KitRequirement[] = [
  { category: "grains", minQuantity: 1, maxQuantity: null, required: true, priority: 0 },
  { category: "pasta", minQuantity: 1, maxQuantity: null, required: true, priority: 1 },
  { category: "canned", minQuantity: 2, maxQuantity: null, required: true, priority: 2 },
];

function stockItem(
  id: string,
  productName: string,
  category: string,
  quantity: number
): KitInventoryItem {
  return {
    id,
    productName,
    category,
    quantity,
    unit: "pcs",
    expirationDate: new Date("2026-12-30T12:00:00Z"),
    status: "received",
    estimatedPrice: 50,
  };
}

describe("calculateTemplateCapacity", () => {
  it("computes 36 kits from the seeded demo stock for the single template", () => {
    const inventory: KitInventoryItem[] = [
      stockItem("g1", "Крупа 1", "grains", 40),
      stockItem("g2", "Крупа 2", "grains", 27),
      stockItem("p1", "Макароны 1", "pasta", 40),
      stockItem("p2", "Макароны 2", "pasta", 22),
      stockItem("c1", "Консервы 1", "canned", 50),
      stockItem("c2", "Консервы 2", "canned", 22),
    ];

    const capacity = calculateTemplateCapacity(
      singleTemplate,
      singleRequirements,
      inventory,
      seededAt
    );

    expect(capacity).toBe(36);
  });
});
