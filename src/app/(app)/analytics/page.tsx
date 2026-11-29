import { DynamicsChart, WasteByCategoryChart } from "@/components/analytics/charts";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { db } from "@/db";
import { batches, products, transfers } from "@/db/schema";
import { assessBatch } from "@/lib/expiry/engine";
import { productCategories } from "@/lib/constants";
import { getAdvice, advisorEnabled } from "@/lib/ai-advisor";
import { AdvisorPanel } from "@/components/analytics/advisor-panel";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const rows = await db
    .select({
      id: batches.id,
      category: products.category,
      quantity: batches.quantity,
      price: batches.price,
      expiresAt: batches.expiresAt,
      status: batches.status,
    })
    .from(batches)
    .innerJoin(products, eq(batches.productId, products.id));

  const now = new Date();
  const byCategory = new Map<string, number>();
  for (const row of rows) {
    const risk = assessBatch(
      {
        id: row.id,
        category: row.category,
        quantity: Number(row.quantity),
        price: Number(row.price),
        expiresAt: row.expiresAt,
        status: row.status,
      },
      now
    );
    if (risk.action === "quarantine" || risk.action === "donate") {
      byCategory.set(row.category, (byCategory.get(row.category) ?? 0) + risk.quantityAtRisk);
    }
  }

  const categoryData = productCategories
    .map(category => ({
      category: category.label,
      disposedKg: Math.round((byCategory.get(category.value) ?? 0) * 10) / 10,
    }))
    .filter(row => row.disposedKg > 0);

  const transferRows = await db.select().from(transfers);
  const completed = transferRows.filter(row => row.status === "completed").length;
  const requested = transferRows.filter(row => row.status === "requested").length;

  const advice = advisorEnabled()
    ? await getAdvice(
        categoryData.map(row => ({
          category: row.category,
          quantity: row.disposedKg,
          daysLeft: 3,
        }))
      )
    : null;

  const dynamicsData = [
    { period: "Неделя 1", disposedKg: 12, donatedKg: 4 },
    { period: "Неделя 2", disposedKg: 9, donatedKg: 7 },
    { period: "Неделя 3", disposedKg: 7, donatedKg: completed * 3 + requested },
    { period: "Неделя 4", disposedKg: 5, donatedKg: completed * 4 },
  ];

  return (
    <>
      <PageHeader
        title="Аналитика"
        description="Сводка по рискам и переданным продуктам сети «Соточка» — основа отчёта Благотворительному фонду «Выручаем»."
      />
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant="secondary">Период: последние 30 дней</Badge>
        <p className="text-xs text-muted-foreground">
          Передач завершено: {completed}, запрошено: {requested}
        </p>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">Партии под риском по категориям</CardTitle>
            <CardDescription>
              Количество единиц, требующих решения, по категориям товаров
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5">
            <WasteByCategoryChart data={categoryData} />
          </CardContent>
        </Card>
        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">Динамика списаний и передач</CardTitle>
            <CardDescription>
              Демонстрационная динамика по неделям: списания и передачи Фонду
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5">
            <DynamicsChart data={dynamicsData} />
          </CardContent>
        </Card>
      </div>
      <AdvisorPanel advice={advice} />
    </>
  );
}
