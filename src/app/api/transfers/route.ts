import { db } from "@/db";
import { batches, transfers } from "@/db/schema";
import { canReserveForDonation } from "@/lib/expiry/engine";
import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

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

  const [existing] = await db
    .select()
    .from(transfers)
    .where(eq(transfers.idempotencyKey, idempotencyKey));
  if (existing) {
    return NextResponse.json({ ok: true, idempotent: true, transferId: existing.id });
  }

  const [batch] = await db.select().from(batches).where(eq(batches.id, batchId));
  if (!batch) {
    return NextResponse.json({ error: "Партия не найдена." }, { status: 404 });
  }

  if (batch.version !== expectedVersion) {
    return NextResponse.json({ error: "Партия изменена. Обновите данные и повторите." }, { status: 409 });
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
    return NextResponse.json({ error: check.reason }, { status: 409 });
  }

  const [sumResult] = await db
    .select({ total: sql<string>`coalesce(sum(${transfers.quantity}), 0)` })
    .from(transfers)
    .where(eq(transfers.batchId, batchId));
  const transferredTotal = Number(sumResult.total);
  const batchQuantity = Number(batch.quantity);

  if (transferredTotal + quantity > batchQuantity) {
    await db.insert(transfers).values({
      batchId,
      charityId,
      quantity: String(quantity),
      status: "disputed",
      idempotencyKey,
      version: 1,
    });
    return NextResponse.json(
      { error: "Запрошенное количество превышает остаток. Переча вынесена на ручную проверку." },
      { status: 409 }
    );
  }

  await db.insert(transfers).values({
    batchId,
    charityId,
    quantity: String(quantity),
    status: "requested",
    idempotencyKey,
    version: 1,
  });
  await db
    .update(batches)
    .set({ status: "reserved", version: sql`${batches.version} + 1` })
    .where(eq(batches.id, batchId));

  return NextResponse.json({ ok: true });
}
