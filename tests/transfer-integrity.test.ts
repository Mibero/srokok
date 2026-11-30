import { describe, expect, it } from "vitest";
import {
  availableAfterReservations,
  calculateReservedQuantity,
  computeRequestFingerprint,
  decideReservation,
  type TransferQuantity,
} from "../src/lib/transfer-integrity";

const batchQuantity = 10;

function transfers(...entries: Array<[quantity: number, status: TransferQuantity["status"]]>): TransferQuantity[] {
  return entries.map(([quantity, status]) => ({ quantity, status }));
}

describe("decideReservation", () => {
  it("allows a full transfer and marks the batch reserved", () => {
    const decision = decideReservation(batchQuantity, [], 10);
    expect(decision.allowed).toBe(true);
    expect(decision.reservedAfter).toBe(10);
    expect(decision.availableQuantity).toBe(0);
    expect(decision.nextBatchStatus).toBe("reserved");
  });

  it("keeps the batch active after a partial transfer", () => {
    const decision = decideReservation(batchQuantity, [], 4);
    expect(decision.allowed).toBe(true);
    expect(decision.reservedAfter).toBe(4);
    expect(decision.availableQuantity).toBe(6);
    expect(decision.nextBatchStatus).toBe("active");
  });

  it("rejects requests beyond the remaining stock", () => {
    const existing = transfers([4, "requested"], [3, "confirmed"]);
    const decision = decideReservation(batchQuantity, existing, 4);
    expect(decision.allowed).toBe(false);
    expect(decision.availableQuantity).toBe(3);
    expect(decision.nextBatchStatus).toBe("active");
  });

  it("emulates two parallel reserves without exceeding the stock", () => {
    const requestedQuantities = [8, 8];
    let reserved: TransferQuantity[] = [];
    const decisions = requestedQuantities.map(requestedQuantity => {
      const decision = decideReservation(batchQuantity, reserved, requestedQuantity);
      if (decision.allowed) {
        reserved = [...reserved, { quantity: requestedQuantity, status: "requested" as const }];
      }
      return decision;
    });

    expect(decisions[0].allowed).toBe(true);
    expect(decisions[1].allowed).toBe(false);

    const totalReserved = reserved.reduce((sum, transfer) => sum + Number(transfer.quantity), 0);
    expect(totalReserved).toBe(8);
    expect(totalReserved).toBeLessThanOrEqual(batchQuantity);
    expect(calculateReservedQuantity(reserved)).toBe(totalReserved);
  });

  it("releases stock for cancelled, rejected and disputed transfers", () => {
    const existing = transfers([6, "completed"], [4, "cancelled"], [5, "rejected"], [3, "disputed"]);
    expect(calculateReservedQuantity(existing)).toBe(6);
    const decision = decideReservation(batchQuantity, existing, 4);
    expect(decision.allowed).toBe(true);
    expect(decision.availableQuantity).toBe(0);
    expect(decision.nextBatchStatus).toBe("reserved");
  });

  it("rejects non-positive quantities", () => {
    expect(decideReservation(batchQuantity, [], 0).allowed).toBe(false);
    expect(decideReservation(batchQuantity, [], -2).allowed).toBe(false);
  });

  it("counts string quantities from numeric columns", () => {
    const existing: TransferQuantity[] = [
      { quantity: "2.5", status: "requested" },
      { quantity: "1.5", status: "confirmed" },
    ];
    const decision = decideReservation(batchQuantity, existing, 5);
    expect(decision.allowed).toBe(true);
    expect(decision.reservedAfter).toBe(9);
    expect(decision.availableQuantity).toBe(1);
  });
});

describe("computeRequestFingerprint", () => {
  it("is stable for the same logical request regardless of case and spacing", () => {
    expect(computeRequestFingerprint({ charityId: " ABC ", batchId: "B1", quantity: 3 })).toBe(
      computeRequestFingerprint({ charityId: "abc", batchId: "b1", quantity: 3 })
    );
  });

  it("changes when the quantity changes", () => {
    expect(computeRequestFingerprint({ charityId: "a", batchId: "b", quantity: 3 })).not.toBe(
      computeRequestFingerprint({ charityId: "a", batchId: "b", quantity: 4 })
    );
  });

  it("changes when the batch or charity changes", () => {
    expect(computeRequestFingerprint({ charityId: "a", batchId: "b", quantity: 3 })).not.toBe(
      computeRequestFingerprint({ charityId: "a", batchId: "c", quantity: 3 })
    );
    expect(computeRequestFingerprint({ charityId: "a", batchId: "b", quantity: 3 })).not.toBe(
      computeRequestFingerprint({ charityId: "d", batchId: "b", quantity: 3 })
    );
  });
});

describe("fractional quantities", () => {
  it("reserves 0.100 then 0.200 from 0.300 without float drift", () => {
    const existing = [{ quantity: 0.1, status: "requested" as const }];
    const decision = decideReservation(0.3, existing, 0.2);
    expect(decision.allowed).toBe(true);
    expect(decision.availableQuantity).toBe(0);
    expect(decision.nextBatchStatus).toBe("reserved");
    expect(availableAfterReservations(0.3, [{ quantity: "0.100" }, { quantity: "0.200" }])).toBe(0);
  });
});
