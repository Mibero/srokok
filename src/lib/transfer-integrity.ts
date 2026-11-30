export const reservingStatuses = ["requested", "confirmed", "completed"] as const;

export const releasingStatuses = ["disputed", "cancelled", "rejected"] as const;

export type TransferStatus =
  | (typeof reservingStatuses)[number]
  | (typeof releasingStatuses)[number];

export type TransferQuantity = {
  quantity: number | string;
  status: TransferStatus;
};

export type BatchStatusAfterTransfer = "active" | "reserved";

export type ReservationDecision = {
  allowed: boolean;
  reservedQuantity: number;
  availableQuantity: number;
  reservedAfter: number;
  nextBatchStatus: BatchStatusAfterTransfer;
};

export type RequestFingerprintInput = {
  charityId: string;
  batchId: string;
  quantity: number;
};

export function isReservingStatus(status: TransferStatus): boolean {
  return (reservingStatuses as readonly string[]).includes(status);
}

export function calculateReservedQuantity(existing: TransferQuantity[]): number {
  return existing
    .filter(transfer => isReservingStatus(transfer.status))
    .reduce((sum, transfer) => sum + Number(transfer.quantity), 0);
}

export function calculateAvailableQuantity(
  batchQuantity: number,
  existing: TransferQuantity[]
): number {
  return Math.max(0, batchQuantity - calculateReservedQuantity(existing));
}

export function availableAfterReservations(
  batchQuantity: number,
  reservations: Array<{ quantity: string | number }>
): number {
  return calculateAvailableQuantity(
    batchQuantity,
    reservations.map((reservation) => ({
      quantity: reservation.quantity,
      status: "requested" as const,
    }))
  );
}

export function decideReservation(
  batchQuantity: number,
  existing: TransferQuantity[],
  requestedQuantity: number
): ReservationDecision {
  const reservedQuantity = calculateReservedQuantity(existing);
  const availableQuantity = batchQuantity - reservedQuantity;

  if (requestedQuantity <= 0 || requestedQuantity > availableQuantity) {
    return {
      allowed: false,
      reservedQuantity,
      availableQuantity,
      reservedAfter: reservedQuantity,
      nextBatchStatus: "active",
    };
  }

  const reservedAfter = reservedQuantity + requestedQuantity;

  return {
    allowed: true,
    reservedQuantity,
    availableQuantity: batchQuantity - reservedAfter,
    reservedAfter,
    nextBatchStatus: reservedAfter === batchQuantity ? "reserved" : "active",
  };
}

export function computeRequestFingerprint(input: RequestFingerprintInput): string {
  return JSON.stringify({
    charityId: input.charityId.trim().toLowerCase(),
    batchId: input.batchId.trim().toLowerCase(),
    quantity: input.quantity,
  });
}
