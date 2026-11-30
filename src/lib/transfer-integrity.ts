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

export const QUANTITY_SCALE = 1000;

export function toMilli(value: number | string): number {
  return Math.round(Number(value) * QUANTITY_SCALE);
}

export function fromMilli(value: number): number {
  return Math.round(value) / QUANTITY_SCALE;
}

export function hasValidPrecision(value: number | string): boolean {
  const text = String(value);
  const match = /^\d+(?:\.(\d+))?$/.exec(text);
  if (!match) return false;
  return (match[1]?.length ?? 0) <= 3;
}

export function calculateReservedQuantity(existing: TransferQuantity[]): number {
  const milli = existing
    .filter(transfer => isReservingStatus(transfer.status))
    .reduce((sum, transfer) => sum + toMilli(transfer.quantity), 0);
  return fromMilli(milli);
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
  const reserved = reservations.reduce(
    (sum, reservation) => sum + toMilli(reservation.quantity),
    0
  );
  return fromMilli(Math.max(0, toMilli(batchQuantity) - reserved));
}

export function decideReservation(
  batchQuantity: number,
  existing: TransferQuantity[],
  requestedQuantity: number
): ReservationDecision {
  const batchMilli = toMilli(batchQuantity);
  const reservedMilli = existing
    .filter(transfer => isReservingStatus(transfer.status))
    .reduce((sum, transfer) => sum + toMilli(transfer.quantity), 0);
  const availableMilli = Math.max(0, batchMilli - reservedMilli);
  const requestedMilli = toMilli(requestedQuantity);

  if (requestedMilli <= 0 || requestedMilli > availableMilli) {
    return {
      allowed: false,
      reservedQuantity: fromMilli(reservedMilli),
      availableQuantity: fromMilli(availableMilli),
      reservedAfter: fromMilli(reservedMilli),
      nextBatchStatus: "active",
    };
  }

  const reservedAfterMilli = reservedMilli + requestedMilli;

  return {
    allowed: true,
    reservedQuantity: fromMilli(reservedMilli),
    availableQuantity: fromMilli(batchMilli - reservedAfterMilli),
    reservedAfter: fromMilli(reservedAfterMilli),
    nextBatchStatus: reservedAfterMilli === batchMilli ? "reserved" : "active",
  };
}

export function computeRequestFingerprint(input: RequestFingerprintInput): string {
  return JSON.stringify({
    charityId: input.charityId.trim().toLowerCase(),
    batchId: input.batchId.trim().toLowerCase(),
    quantity: input.quantity,
  });
}
