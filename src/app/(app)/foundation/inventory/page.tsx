import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/db";
import { fundInventoryItems } from "@/db/schema";
import { Boxes, CircleAlert, Coins, PackageCheck } from "lucide-react";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  received: "Принято",
  allocated: "В наборе",
  issued: "Выдано",
  written_off: "Списано",
};

function riskZone(expirationDate: Date, now: Date): string {
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const expiry = Date.UTC(
    expirationDate.getUTCFullYear(),
    expirationDate.getUTCMonth(),
    expirationDate.getUTCDate()
  );
  const days = Math.floor((expiry - start) / 86400000);
  if (days < 0) return "Просрочено";
  if (days <= 1) return "Сегодня/завтра";
  if (days < 3) return "< 3 дней";
  if (days < 7) return "< 7 дней";
  return "Норма";
}

function riskTone(zone: string): "destructive" | "secondary" | "outline" {
  if (zone === "Просрочено" || zone === "Сегодня/завтра") return "destructive";
  if (zone === "< 3 дней" || zone === "< 7 дней") return "secondary";
  return "outline";
}

export default async function InventoryPage() {
  const now = new Date();
  const items = await db
    .select()
    .from(fundInventoryItems)
    .orderBy(asc(fundInventoryItems.expirationDate));

  const totalQuantity = items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const atRisk = items.filter((item) => {
    const zone = riskZone(item.expirationDate, now);
    return zone !== "Норма" && item.status !== "written_off";
  }).length;
  const totalValue = items.reduce(
    (sum, item) => sum + (item.estimatedPrice ? Number(item.estimatedPrice) * Number(item.quantity) : 0),
    0
  );
  const allocated = items
    .filter((item) => item.status === "allocated")
    .reduce((sum, item) => sum + Number(item.quantity), 0);

  return (
    <>
      <PageHeader
        title="Склад Фонда"
        description="Демонстрационные остатки склада Благотворительного фонда «Выручаем». Реальных интеграций с X5 и Фондом нет."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Всего единиц" value={String(totalQuantity)} unit="ед." hint="Остатки на демо-складе" icon={Boxes} />
        <StatCard title="В зоне риска" value={String(atRisk)} unit="поз." hint="Срок истекает в ближайшие 7 дней" icon={CircleAlert} tone="risk" />
        <StatCard title="Оценочная стоимость" value={`${Math.round(totalValue).toLocaleString("ru-RU")} ₽`} hint="Демо-оценка, не бухгалтерская" icon={Coins} />
        <StatCard title="Выделено в наборы" value={String(allocated)} unit="ед." hint="Позиции со статусом «В наборе»" icon={PackageCheck} tone="success" />
      </div>
      <Card className="mt-6 py-5">
        <CardHeader className="px-5">
          <CardTitle className="text-base">Складские остатки</CardTitle>
        </CardHeader>
        <CardContent className="px-5">
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Товар</TableHead>
                  <TableHead>Категория</TableHead>
                  <TableHead>Количество</TableHead>
                  <TableHead>Срок до</TableHead>
                  <TableHead>Риск</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Оценка</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const zone = riskZone(item.expirationDate, now);
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.productName}</TableCell>
                      <TableCell>{item.category}</TableCell>
                      <TableCell className="tabular-nums">{item.quantity} {item.unit}</TableCell>
                      <TableCell>{item.expirationDate.toLocaleDateString("ru-RU")}</TableCell>
                      <TableCell><Badge variant={riskTone(zone)}>{zone}</Badge></TableCell>
                      <TableCell><Badge variant="outline">{statusLabels[item.status] ?? item.status}</Badge></TableCell>
                      <TableCell className="tabular-nums">
                        {item.estimatedPrice ? `${Math.round(Number(item.estimatedPrice) * Number(item.quantity)).toLocaleString("ru-RU")} ₽` : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
