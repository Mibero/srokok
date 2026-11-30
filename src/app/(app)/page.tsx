import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { db } from "@/db";
import { batches, charities, products, stores, transfers } from "@/db/schema";
import { assessBatch, resolveThresholds } from "@/lib/expiry/engine";
import { partnerFund } from "@/lib/constants";
import { eq } from "drizzle-orm";
import { HandHeart, Package, TriangleAlert, Wallet } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const now = new Date();
  const rows = await db
    .select({
      id: batches.id,
      productName: products.name,
      category: products.category,
      quantity: batches.quantity,
      price: batches.price,
      expiresAt: batches.expiresAt,
      status: batches.status,
      categoryThresholds: stores.categoryThresholds,
    })
    .from(batches)
    .innerJoin(products, eq(batches.productId, products.id))
    .innerJoin(stores, eq(batches.storeId, stores.id));

  const risks = rows.map(row =>
    assessBatch(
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
    )
  );

  const atRisk = risks.filter(r => r.level === "risk" || r.level === "critical");
  const valueAtRisk = atRisk.reduce((sum, r) => sum + r.valueAtRisk, 0);
  const donatedRows = await db
    .select({
      quantity: transfers.quantity,
      charityName: charities.name,
      status: transfers.status,
    })
    .from(transfers)
    .innerJoin(charities, eq(transfers.charityId, charities.id));
  const donatedQuantity = donatedRows
    .filter(r => r.status === "completed")
    .reduce((sum, r) => sum + Number(r.quantity), 0);
  const urgent = risks
    .filter(r => r.action === "donate" || r.action === "discount")
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 5);
  const urgentNames = new Map(rows.map(r => [r.id, r.productName]));

  return (
    <>
      <PageHeader
        title="Дашборд"
        description={`Оперативная сводка для ${partnerFund}: какие партии сети «Соточка» требуют решения, что уже спасено и передано.`}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Партии под риском"
          value={String(atRisk.length)}
          unit="шт."
          hint="Срок годности истекает в ближайшие дни"
          icon={TriangleAlert}
          tone="risk"
        />
        <StatCard
          title="Стоимость под риском"
          value={`${Math.round(valueAtRisk).toLocaleString("ru-RU")} ₽`}
          hint="Оценка товара, который можно спасти"
          icon={Wallet}
          tone="neutral"
        />
        <StatCard
          title="Передано Фонду"
          value={String(donatedQuantity)}
          unit="ед."
          hint="Пригодные продукты по завершённым передачам"
          icon={HandHeart}
          tone="success"
        />
      </div>
      <div className="mt-6 grid gap-6 md:mt-8 lg:grid-cols-2">
        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">Партии, требующие решения</CardTitle>
            <CardDescription>
              Рекомендации выставляет детерминированный движок без участия ИИ
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5">
            <ul className="flex flex-col gap-2">
              {urgent.map(risk => (
                <li
                  key={risk.batchId}
                  className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-4 py-3 text-sm"
                >
                  <span className="font-medium">{urgentNames.get(risk.batchId)}</span>
                  <span className="text-muted-foreground">
                    {risk.daysLeft} дн. · {risk.action === "donate" ? "Фонду" : "Скидка"}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="py-5">
          <CardHeader className="px-5">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">Прозрачность пожертвований</CardTitle>
              <Badge variant="secondary">{partnerFund}</Badge>
            </div>
            <CardDescription>
              Каждая передача фиксируется в журнале и попадает в отчётность фонда
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-5">
            <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
              <li className="flex flex-col gap-1 rounded-lg bg-muted/50 px-4 py-3">
                <span className="font-medium text-foreground">Журнал передач</span>
                {donatedRows.length} записей по получателям Фонда
              </li>
              <li className="flex flex-col gap-1 rounded-lg bg-muted/50 px-4 py-3">
                <span className="font-medium text-foreground">Отчёт фонду</span>
                Сводка по категориям и количеству — на странице «Аналитика»
              </li>
            </ul>
            <Button asChild variant="outline" className="self-start">
              <Link href="/charity">
                Перейти к передачам
                <Package className="size-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
