import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db";
import {
  fundInventoryItems,
  kitTemplateRequirements,
  kitTemplates,
} from "@/db/schema";
import { calculateTemplateCapacity } from "@/lib/kits/capacity";
import { Boxes, CircleAlert, HeartHandshake, Trash2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function FoundationReportPage() {
  const [inventory, templates, allRequirements] = await Promise.all([
    db.select().from(fundInventoryItems),
    db.select().from(kitTemplates),
    db.select().from(kitTemplateRequirements),
  ]);

  const items = inventory.map((item) => ({
    id: item.id,
    productName: item.productName,
    category: item.category,
    quantity: Number(item.quantity),
    unit: item.unit,
    expirationDate: item.expirationDate,
    status: item.status,
    estimatedPrice: item.estimatedPrice === null ? null : Number(item.estimatedPrice),
  }));

  const now = new Date();
  const potentialUnits = items
    .filter((item) => item.status === "received")
    .reduce((sum, item) => sum + item.quantity, 0);
  const potentialValue = items
    .filter((item) => item.status === "received")
    .reduce((sum, item) => sum + (item.estimatedPrice ?? 0) * item.quantity, 0);
  const allocated = items
    .filter((item) => item.status === "allocated")
    .reduce((sum, item) => sum + item.quantity, 0);
  const issued = items
    .filter((item) => item.status === "issued")
    .reduce((sum, item) => sum + item.quantity, 0);
  const writtenOff = items
    .filter((item) => item.status === "written_off")
    .reduce((sum, item) => sum + item.quantity, 0);
  const riskUnits = items
    .filter((item) => {
      if (item.status !== "received") return false;
      const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
      const expiry = Date.UTC(
        item.expirationDate.getUTCFullYear(),
        item.expirationDate.getUTCMonth(),
        item.expirationDate.getUTCDate()
      );
      const days = Math.floor((expiry - start) / 86400000);
      return days >= 0 && days < 7;
    })
    .reduce((sum, item) => sum + item.quantity, 0);

  const requirementsByTemplate = new Map<string, typeof allRequirements>();
  for (const requirement of allRequirements) {
    const list = requirementsByTemplate.get(requirement.templateId) ?? [];
    list.push(requirement);
    requirementsByTemplate.set(requirement.templateId, list);
  }

  const capacities = templates
    .filter((template) => template.isActive)
    .map((template) => ({
      name: template.name,
      count: calculateTemplateCapacity(
        {
          id: template.id,
          name: template.name,
          householdType: template.householdType,
          excludedCategories: template.excludedCategories ?? [],
        },
        (requirementsByTemplate.get(template.id) ?? []).map((requirement) => ({
          category: requirement.category,
          minQuantity: Number(requirement.minQuantity),
          maxQuantity: requirement.maxQuantity === null ? null : Number(requirement.maxQuantity),
          required: requirement.required,
          priority: requirement.priority,
        })),
        items,
        now
      ),
    }));

  return (
    <>
      <PageHeader
        title="Отчёт Фонду"
        description="Демонстрационные данные. Потенциальная, зарезервированная и фактически выданная помощь разделены: запланированное не считается выданным."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Потенциально доступно" value={String(potentialUnits)} unit="ед." hint="Остатки статуса «Принято»" icon={Boxes} />
        <StatCard title="Оценочная стоимость остатков" value={`${Math.round(potentialValue).toLocaleString("ru-RU")} ₽`} hint="Демо-оценка, не бухгалтерская" icon={Boxes} />
        <StatCard title="Выделено в наборы" value={String(allocated)} unit="ед." hint="Зарезервировано, ещё не выдано" icon={CircleAlert} tone="risk" />
        <StatCard title="Фактически выдано" value={String(issued)} unit="ед." hint="Только статус «Выдано»" icon={HeartHandshake} tone="success" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">Списания и риски</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 px-5 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span>В зоне риска (&lt; 7 дней)</span>
              <Badge variant="secondary">{riskUnits} ед.</Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
              <span>Списано</span>
              <Badge variant="destructive"><Trash2 className="mr-1 size-3" />{writtenOff} ед.</Badge>
            </div>
          </CardContent>
        </Card>
        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">Ёмкость по шаблонам</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 px-5 text-sm">
            {capacities.map((capacity) => (
              <div key={capacity.name} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <span>{capacity.name}</span>
                <span className="font-medium">{capacity.count} наборов</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
