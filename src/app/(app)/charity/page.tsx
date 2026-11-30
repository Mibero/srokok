import { PageHeader } from "@/components/layout/page-header";
import {
  TransferForm,
  TransferRequests,
  type TransferRequestRow,
  type TransferBatchOption,
} from "@/components/charity/transfer-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db";
import { batches, charities, products, transfers } from "@/db/schema";
import { assessBatch } from "@/lib/expiry/engine";
import { availableAfterReservations, reservingStatuses } from "@/lib/transfer-integrity";
import { partnerFund } from "@/lib/constants";
import { eq, inArray, sql } from "drizzle-orm";
import { FileText } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CharityPage() {
  const transferRows = await db
    .select({
      id: transfers.id,
      productName: products.name,
      charityName: charities.name,
      quantity: transfers.quantity,
      status: transfers.status,
      transferredAt: transfers.transferredAt,
    })
    .from(transfers)
    .innerJoin(batches, eq(transfers.batchId, batches.id))
    .innerJoin(products, eq(batches.productId, products.id))
    .innerJoin(charities, eq(transfers.charityId, charities.id));

  const requestRows: TransferRequestRow[] = transferRows.map(row => ({
    id: row.id,
    productName: row.productName,
    charityName: row.charityName,
    quantity: Number(row.quantity),
    status: row.status,
    transferredAt: row.transferredAt.toLocaleDateString("ru-RU"),
  }));

  const batchRows = await db
    .select({
      id: batches.id,
      productName: products.name,
      quantity: batches.quantity,
      price: batches.price,
      expiresAt: batches.expiresAt,
      status: batches.status,
      version: batches.version,
    })
    .from(batches)
    .innerJoin(products, eq(batches.productId, products.id));

  const reservedByBatch = new Map<string, number>();
  const reservedRows = await db
    .select({ batchId: transfers.batchId, total: sql<string>`coalesce(sum(${transfers.quantity}), 0)` })
    .from(transfers)
    .where(inArray(transfers.status, [...reservingStatuses]))
    .groupBy(transfers.batchId);
  for (const reserved of reservedRows) {
    reservedByBatch.set(reserved.batchId, Number(reserved.total));
  }

  const options: TransferBatchOption[] = batchRows
    .map(row => {
      const risk = assessBatch(
        {
          id: row.id,
          category: "",
          quantity: Number(row.quantity),
          price: Number(row.price),
          expiresAt: row.expiresAt,
          status: row.status,
        },
        new Date()
      );
      const availableQuantity = availableAfterReservations(Number(row.quantity), [
        { quantity: reservedByBatch.get(row.id) ?? 0 },
      ]);
      return {
        id: row.id,
        label: `${row.productName} · свободно ${availableQuantity} ед. · ${risk.daysLeft} дн.`,
        availableQuantity,
        unit: "ед.",
        version: row.version,
      };
    })
    .filter(option => {
      const row = batchRows.find(batch => batch.id === option.id);
      if (!row || row.status !== "active") return false;
      const risk = assessBatch(
        {
          id: row.id,
          category: "",
          quantity: Number(row.quantity),
          price: Number(row.price),
          expiresAt: row.expiresAt,
          status: row.status,
        },
        new Date()
      );
      return risk.action !== "manager_check" && risk.action !== "quarantine" && option.availableQuantity > 0;
    });

  return (
    <>
      <PageHeader
        title="Передача Фонду"
        description={`Запросы и передачи пригодных продуктов получателям ${partnerFund}. Каждая передача проверяется детерминированным кодом: просрочка не попадает к благополучателю.`}
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-4 lg:col-span-3">
          <Card className="py-5">
            <CardHeader className="flex flex-row items-center gap-2 px-5">
              <CardTitle className="text-base">Запросы и передачи</CardTitle>
              <Badge variant="secondary">Демо-данные</Badge>
            </CardHeader>
            <CardContent className="px-5">
              <TransferRequests rows={requestRows} />
            </CardContent>
          </Card>
          <TransferForm batches={options} />
        </div>
        <div className="lg:col-span-2">
          <Card className="gap-4 py-5">
            <CardHeader className="px-5">
              <CardTitle className="text-base">Как устроен учёт</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 px-5 text-sm text-muted-foreground">
              <p className="flex gap-3">
                <FileText className="mt-0.5 size-4 shrink-0" />
                Каждая передача получает запись в журнале: организация, партия, количество, дата и статус.
              </p>
              <p className="flex gap-3">
                <FileText className="mt-0.5 size-4 shrink-0" />
                До резервирования код проверяет срок годности, статус партии и остаток количества.
              </p>
              <p className="flex gap-3">
                <FileText className="mt-0.5 size-4 shrink-0" />
                Итоги за период доступны на странице «Аналитика» — это основа отчёта для Фонда.
              </p>
              <p className="rounded-md bg-muted px-4 py-3 text-xs">
                Демонстрационный режим: интеграции с X5, кассами и ERP не подключены,
                все данные синтетические. Магазины — вымышленная сеть «Соточка».
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
