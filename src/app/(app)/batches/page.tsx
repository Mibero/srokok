import { BatchesTable } from "@/components/batches/batches-table";
import { PageHeader } from "@/components/layout/page-header";
import { db } from "@/db";
import { batches, products, stores } from "@/db/schema";
import { assessBatch, resolveThresholds } from "@/lib/expiry/engine";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function BatchesPage() {
  const rows = await db
    .select({
      id: batches.id,
      productName: products.name,
      category: products.category,
      unit: products.unit,
      quantity: batches.quantity,
      expiresAt: batches.expiresAt,
      price: batches.price,
      status: batches.status,
      storeId: batches.storeId,
      storeName: stores.name,
      categoryThresholds: stores.categoryThresholds,
    })
    .from(batches)
    .innerJoin(products, eq(batches.productId, products.id))
    .innerJoin(stores, eq(batches.storeId, stores.id));

  const now = new Date();
  const data = rows.map(row => {
    const risk = assessBatch(
      {
        id: row.id,
        category: row.category,
        quantity: Number(row.quantity),
        price: Number(row.price),
        expiresAt: row.expiresAt,
        status: row.status,
      },
      now,
      resolveThresholds(row.categoryThresholds, row.category)
    );
    return {
      id: row.id,
      productName: row.productName,
      category: row.category,
      storeId: row.storeId,
      storeName: row.storeName,
      quantity: Number(row.quantity),
      unit: row.unit,
      expiresAt: row.expiresAt.toLocaleDateString("ru-RU"),
      status: row.status,
      urgency: risk.level,
      action: risk.action,
      daysLeft: risk.daysLeft,
    };
  });

  return (
    <>
      <PageHeader
        title="Партии"
        description="Партии сети «Соточка» с остатками сроков годности. Срочность и рекомендации рассчитываются детерминированным кодом без участия ИИ."
      />
      <BatchesTable batches={data} />
    </>
  );
}
