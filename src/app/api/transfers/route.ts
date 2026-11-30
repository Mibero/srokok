import { db } from "@/db";
import { batches, charities, transfers } from "@/db/schema";
import { canReserveForDonation } from "@/lib/expiry/engine";
import { computeRequestFingerprint, reservingStatuses } from "@/lib/transfer-integrity";
import { and, eq, inArray, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

class BatchVersionConflictError extends Error {}

const disputeReason = "Запрошенное количество превышает остаток. Передача вынесена на ручную проверку.";
const versionConflictReason = "Партия изменена. Обновите данные и повторите.";

export async function POST(request: Request) {
  const body = await request.json();
  const charityId = String(body.charityId ?? "");
  const batchId = String(body.batchId ?? "");
  const quantity = Number(body.quantity);
  const idempotencyKey = String(body.idempotencyKey ?? "");
  const expectedVersion = Number(body.expectedVersion ?? 1);

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (
    !uuidPattern.test(charityId) ||
    !uuidPattern.test(batchId) ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !idempotencyKey
  ) {
    return NextResponse.json({ error: "Некорректные параметры передачи." }, { status: 400 });
  }

  const fingerprint = computeRequestFingerprint({ charityId, batchId, quantity });

  try {
    const result = await db.transaction(async tx => {
      const [existing] = await tx
        .select()
        .from(transfers)
        .where(eq(transfers.idempotencyKey, idempotencyKey))
        .for("update");
      if (existing) {
        if (existing.requestFingerprint !== fingerprint) {
          return { outcome: "error", status: 409, error: "Ключ идемпотентности уже использован с другим составом запроса." } as const;
        }
        if (existing.status === "disputed") {
          return { outcome: "error", status: 409, error: disputeReason } as const;
        }
        return { outcome: "idempotent", transferId: existing.id } as const;
      }

      const [charity] = await tx
        .select({ id: charities.id })
        .from(charities)
        .where(eq(charities.id, charityId));
      if (!charity) {
        return { outcome: "error", status: 400, error: "Организация не найдена." } as const;
      }

      const [batch] = await tx
        .select()
        .from(batches)
        .where(eq(batches.id, batchId))
        .for("update");
      if (!batch) {
        return { outcome: "error", status: 404, error: "Партия не найдена." } as const;
      }

      if (batch.version !== expectedVersion) {
        return { outcome: "error", status: 409, error: versionConflictReason } as const;
      }

      const check = canReserveForDonation(
        {
          id: batch.id,
          category: "",
          quantity: Number(batch.quantity),
          price: Number(batch.price),
          expiresAt: batch.expiresAt,
          status: batch.status,
        },
        new Date(),
        quantity
      );
      if (!check.allowed) {
        return { outcome: "error", status: 409, error: check.reason } as const;
      }

      const reservedRows = await tx
        .select({ quantity: transfers.quantity })
        .from(transfers)
        .where(
          and(eq(transfers.batchId, batchId), inArray(transfers.status, [...reservingStatuses]))
        );
      const reservedQuantity = reservedRows.reduce(
        (sum, row) => sum + Number(row.quantity),
        0
      );
      const batchQuantity = Number(batch.quantity);

      if (reservedQuantity + quantity > batchQuantity) {
        await tx.insert(transfers).values({
          batchId,
          charityId,
          quantity: String(quantity),
          status: "disputed",
          idempotencyKey,
          requestFingerprint: fingerprint,
          version: 1,
        });
        return { outcome: "error", status: 409, error: disputeReason } as const;
      }

      const [inserted] = await tx
        .insert(transfers)
        .values({
          batchId,
          charityId,
          quantity: String(quantity),
          status: "requested",
          idempotencyKey,
          requestFingerprint: fingerprint,
          version: 1,
        })
        .returning({ id: transfers.id });

      const availableAfter = batchQuantity - reservedQuantity - quantity;
      const updated = await tx
        .update(batches)
        .set({
          status: availableAfter === 0 ? "reserved" : "active",
          version: sql`${batches.version} + 1`,
        })
        .where(and(eq(batches.id, batchId), eq(batches.version, expectedVersion)))
        .returning({ id: batches.id });

      if (updated.length === 0) {
        throw new BatchVersionConflictError();
      }

      return { outcome: "created", transferId: inserted.id } as const;
    });

    if (result.outcome === "error") {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    if (result.outcome === "idempotent") {
      return NextResponse.json({ ok: true, idempotent: true, transferId: result.transferId });
    }
    return NextResponse.json({ ok: true, transferId: result.transferId });
  } catch (error) {
    if (error instanceof BatchVersionConflictError) {
      return NextResponse.json({ error: versionConflictReason }, { status: 409 });
    }
    throw error;
  }
}
