import { db } from "@/db";
import { batches, charities, products, stores, transfers } from "@/db/schema";
import { canReserveForDonation, resolveThresholds } from "@/lib/expiry/engine";
import { availableAfterReservations, computeRequestFingerprint, hasValidPrecision, reservingStatuses } from "@/lib/transfer-integrity";
import { and, eq, inArray, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

class BatchVersionConflictError extends Error {}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const direct = (error as { code?: unknown }).code === "23505";
  const cause = (error as { cause?: { code?: unknown } }).cause?.code === "23505";
  return direct || cause;
}

const disputeReason = "Запрошенное количество превышает остаток. Передача вынесена на ручную проверку.";
const versionConflictReason = "Партия изменена. Обновите данные и повторите.";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный JSON." }, { status: 400 });
  }
  const payload = body as Record<string, unknown>;
  const charityId = String(payload.charityId ?? "");
  const batchId = String(payload.batchId ?? "");
  const quantity = Number(payload.quantity);
  const idempotencyKey = String(payload.idempotencyKey ?? "");
  const expectedVersion = Number(payload.expectedVersion ?? 1);

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (
    !uuidPattern.test(charityId) ||
    !uuidPattern.test(batchId) ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !hasValidPrecision(String(payload.quantity ?? "")) ||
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

      const [batchRow] = await tx
        .select({
          batch: batches,
          category: products.category,
          categoryThresholds: stores.categoryThresholds,
        })
        .from(batches)
        .innerJoin(products, eq(batches.productId, products.id))
        .innerJoin(stores, eq(batches.storeId, stores.id))
        .where(eq(batches.id, batchId))
        .for("update", { of: [batches] });
      const batch = batchRow?.batch;
      if (!batch) {
        return { outcome: "error", status: 404, error: "Партия не найдена." } as const;
      }

      const [keyAfterLock] = await tx
        .select()
        .from(transfers)
        .where(eq(transfers.idempotencyKey, idempotencyKey));
      if (keyAfterLock) {
        if (keyAfterLock.requestFingerprint !== fingerprint) {
          return { outcome: "error", status: 409, error: "Ключ идемпотентности уже использован с другим составом запроса." } as const;
        }
        if (keyAfterLock.status === "disputed") {
          return { outcome: "error", status: 409, error: disputeReason } as const;
        }
        return { outcome: "idempotent", transferId: keyAfterLock.id } as const;
      }

      if (batch.version !== expectedVersion) {
        return { outcome: "error", status: 409, error: versionConflictReason } as const;
      }

      const check = canReserveForDonation(
        {
          id: batch.id,
          category: batchRow.category,
          quantity: Number(batch.quantity),
          price: Number(batch.price),
          expiresAt: batch.expiresAt,
          status: batch.status,
        },
        new Date(),
        quantity,
        resolveThresholds(batchRow.categoryThresholds, batchRow.category)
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
      const batchQuantity = Number(batch.quantity);
      const available = availableAfterReservations(batchQuantity, reservedRows);

      if (quantity > available) {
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

      const availableAfter = available - quantity;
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
    if (isUniqueViolation(error)) {
      const [existing] = await db
        .select()
        .from(transfers)
        .where(eq(transfers.idempotencyKey, idempotencyKey));
      if (!existing || existing.requestFingerprint !== fingerprint) {
        return NextResponse.json(
          { error: "Ключ идемпотентности уже использован с другим составом запроса." },
          { status: 409 }
        );
      }
      if (existing.status === "disputed") {
        return NextResponse.json({ error: disputeReason }, { status: 409 });
      }
      return NextResponse.json({ ok: true, idempotent: true, transferId: existing.id });
    }
    throw error;
  }
}
