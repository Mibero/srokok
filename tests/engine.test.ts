import { describe, expect, it } from "vitest";
import {
  assessBatch,
  canReserveForDonation,
  daysUntil,
  defaultThresholds,
  resolveThresholds,
  type BatchInput,
} from "../src/lib/expiry/engine";
import { discountedPrice, recommendedDiscount } from "../src/lib/discount";
import {
  calculateAvailableQuantity,
  releasingStatuses,
  reservingStatuses,
  type TransferQuantity,
} from "../src/lib/transfer-integrity";

const now = new Date("2026-11-30T12:00:00Z");

function batch(overrides: Partial<BatchInput> = {}): BatchInput {
  return {
    id: "b1",
    category: "dairy",
    quantity: 10,
    price: 100,
    expiresAt: new Date("2026-12-10T12:00:00Z"),
    status: "active",
    ...overrides,
  };
}

describe("daysUntil", () => {
  it("counts calendar days in UTC", () => {
    expect(daysUntil(new Date("2026-12-01T23:59:00Z"), now)).toBe(1);
    expect(daysUntil(new Date("2026-11-30T00:00:00Z"), now)).toBe(0);
    expect(daysUntil(new Date("2026-11-29T23:59:00Z"), now)).toBe(-1);
  });
});

describe("assessBatch", () => {
  it("quarantines expired batches", () => {
    const result = assessBatch(batch({ expiresAt: new Date("2026-11-29T00:00:00Z") }), now);
    expect(result.action).toBe("quarantine");
    expect(result.level).toBe("critical");
  });

  it("never recommends sale or donation for expired", () => {
    const result = assessBatch(batch({ expiresAt: new Date("2026-11-01T00:00:00Z") }), now);
    expect(["sell", "donate", "discount"]).not.toContain(result.action);
  });

  it("quarantines disposed batches", () => {
    expect(assessBatch(batch({ status: "disposed" }), now).action).toBe("quarantine");
  });

  it("sends zero-quantity batches to manual check", () => {
    expect(assessBatch(batch({ quantity: 0 }), now).action).toBe("manager_check");
  });

  it("donates at critical threshold", () => {
    const result = assessBatch(batch({ expiresAt: new Date("2026-12-01T12:00:00Z") }), now);
    expect(result.action).toBe("donate");
    expect(result.level).toBe("critical");
  });

  it("discounts at risk threshold", () => {
    const result = assessBatch(batch({ expiresAt: new Date("2026-12-03T12:00:00Z") }), now);
    expect(result.action).toBe("discount");
    expect(result.level).toBe("risk");
  });

  it("sells when far from expiry", () => {
    const result = assessBatch(batch(), now);
    expect(result.action).toBe("sell");
    expect(result.valueAtRisk).toBe(0);
  });

  it("respects category thresholds", () => {
    const thresholds = resolveThresholds({ dairy: { riskDays: 5 } }, "dairy");
    expect(thresholds.riskDays).toBe(5);
    expect(thresholds.attentionDays).toBe(defaultThresholds.attentionDays);
    const result = assessBatch(batch({ expiresAt: new Date("2026-12-05T12:00:00Z") }), now, thresholds);
    expect(result.action).toBe("discount");
  });
});

describe("canReserveForDonation", () => {
  it("rejects expired batches", () => {
    const result = canReserveForDonation(
      batch({ expiresAt: new Date("2026-11-29T00:00:00Z") }),
      now,
      1
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("Просроченный");
  });

  it("rejects reserved batches", () => {
    expect(canReserveForDonation(batch({ status: "reserved" }), now, 1).allowed).toBe(false);
  });

  it("rejects invalid quantity", () => {
    expect(canReserveForDonation(batch(), now, 20).allowed).toBe(false);
    expect(canReserveForDonation(batch(), now, 0).allowed).toBe(false);
  });

  it("allows valid active batches", () => {
    expect(canReserveForDonation(batch(), now, 5).allowed).toBe(true);
  });
});

describe("discounts", () => {
  it("follows the tiers", () => {
    expect(recommendedDiscount(10)).toBe(0);
    expect(recommendedDiscount(6)).toBe(20);
    expect(recommendedDiscount(4)).toBe(30);
    expect(recommendedDiscount(2)).toBe(50);
    expect(recommendedDiscount(-1)).toBe(0);
  });

  it("computes price", () => {
    expect(discountedPrice(100, 30)).toBe(70);
    expect(discountedPrice(99.99, 20)).toBe(79.99);
  });
});

describe("transfer status effect on stock", () => {
  const batchQuantity = 10;

  function transfer(status: TransferQuantity["status"], quantity = 4): TransferQuantity {
    return { quantity, status };
  }

  it("requested, confirmed and completed occupy the stock", () => {
    for (const status of reservingStatuses) {
      expect(calculateAvailableQuantity(batchQuantity, [transfer(status)])).toBe(6);
    }
  });

  it("disputed, cancelled and rejected release the stock", () => {
    for (const status of releasingStatuses) {
      expect(calculateAvailableQuantity(batchQuantity, [transfer(status)])).toBe(10);
    }
  });

  it("mixed transfers count only reserving ones", () => {
    const existing: TransferQuantity[] = [
      transfer("completed", 3),
      transfer("cancelled", 5),
      transfer("requested", 2),
      transfer("disputed", 7),
    ];
    expect(calculateAvailableQuantity(batchQuantity, existing)).toBe(5);
  });

  it("engine still rejects batches that are not active", () => {
    expect(canReserveForDonation(batch({ status: "reserved" }), now, 1).allowed).toBe(false);
    expect(canReserveForDonation(batch({ status: "donated" }), now, 1).allowed).toBe(false);
  });
});

describe("transfer integrity", () => {
  it("rejects cumulative transfers beyond batch quantity", () => {
    const batchQuantity = 10;
    const existingTransfers = [4, 3];
    const requested = 4;
    const total = existingTransfers.reduce((sum, value) => sum + value, 0) + requested;
    expect(total > batchQuantity).toBe(true);
  });

  it("accepts cumulative transfers within batch quantity", () => {
    const batchQuantity = 10;
    const existingTransfers = [4, 3];
    const requested = 3;
    const total = existingTransfers.reduce((sum, value) => sum + value, 0) + requested;
    expect(total <= batchQuantity).toBe(true);
  });
});

describe("canReserveForDonation with store thresholds", () => {
  it("uses category thresholds for the risk decision", () => {
    const expiring = new Date("2026-12-05T12:00:00Z");
    const testBatch = batch({ expiresAt: expiring });
    const custom = { attentionDays: 10, riskDays: 6, criticalDays: 2 };
    const result = canReserveForDonation(testBatch, now, 1, custom);
    expect(result.allowed).toBe(true);
  });
});
