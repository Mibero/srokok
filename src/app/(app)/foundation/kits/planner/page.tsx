"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { KitPlan } from "@/lib/kits/composer";
import { useEffect, useState } from "react";

type Template = {
  id: string;
  name: string;
  householdType: string;
  description: string | null;
};

export default function KitPlannerPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [desiredCount, setDesiredCount] = useState("");
  const [plan, setPlan] = useState<KitPlan | null>(null);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/foundation/kit-templates")
      .then((response) => response.json())
      .then((data) => {
        setTemplates(data.templates ?? []);
        setLoadingTemplates(false);
      })
      .catch(() => {
        setError("Не удалось загрузить шаблоны наборов.");
        setLoadingTemplates(false);
      });
  }, []);

  const calculate = async () => {
    if (!templateId) {
      setError("Выберите шаблон набора.");
      return;
    }
    setCalculating(true);
    setError(null);
    setPlan(null);
    try {
      const body: Record<string, string | number> = { templateId };
      if (desiredCount) body.desiredCount = Number(desiredCount);
      const response = await fetch("/api/foundation/kits/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Не удалось рассчитать наборы.");
        return;
      }
      setPlan(data.plan);
    } catch {
      setError("Не удалось рассчитать наборы.");
    } finally {
      setCalculating(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Планировщик наборов"
        description="Демонстрационные данные. Предпросмотр не меняет данные: он показывает, сколько наборов можно собрать из остатков склада по принципу FEFO — ближайший срок годности первым."
      />
      <Card className="py-5">
        <CardHeader className="px-5">
          <CardTitle className="text-base">Параметры расчёта</CardTitle>
          <CardDescription>Шаблон и желаемое количество наборов</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 px-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="template">Шаблон набора</Label>
            <Select value={templateId} onValueChange={setTemplateId} disabled={loadingTemplates}>
              <SelectTrigger id="template" className="w-full">
                <SelectValue placeholder={loadingTemplates ? "Загрузка…" : "Выберите шаблон"} />
              </SelectTrigger>
              <SelectContent>
                {templates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="count">Желаемое количество (необязательно)</Label>
            <Input
              id="count"
              type="number"
              min="1"
              placeholder="Максимум из остатков"
              value={desiredCount}
              onChange={(event) => setDesiredCount(event.target.value)}
            />
          </div>
          <Button onClick={calculate} disabled={calculating || !templateId} className="self-start">
            {calculating ? "Расчёт…" : "Рассчитать"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Создание наборов и листы сборки будут добавлены отдельно. Сейчас доступен только безопасный предпросмотр.
          </p>
        </CardContent>
      </Card>

      {error ? (
        <Card className="mt-6 border-destructive py-5">
          <CardContent className="px-5 text-sm text-destructive">{error}</CardContent>
        </Card>
      ) : null}

      {plan ? (
        <div className="mt-6 flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="py-5"><CardHeader className="px-5"><CardTitle className="text-sm text-muted-foreground">Можно собрать</CardTitle></CardHeader><CardContent className="px-5 text-3xl font-semibold">{plan.summary.plannedKitsCount}</CardContent></Card>
            <Card className="py-5"><CardHeader className="px-5"><CardTitle className="text-sm text-muted-foreground">Использовано единиц</CardTitle></CardHeader><CardContent className="px-5 text-3xl font-semibold">{plan.summary.totalUnitsUsed}</CardContent></Card>
            <Card className="py-5"><CardHeader className="px-5"><CardTitle className="text-sm text-muted-foreground">Оценочная стоимость</CardTitle></CardHeader><CardContent className="px-5 text-3xl font-semibold">{Math.round(plan.summary.estimatedTotalPrice).toLocaleString("ru-RU")} ₽</CardContent></Card>
          </div>

          {plan.shortages.length > 0 ? (
            <Card className="py-5">
              <CardHeader className="px-5"><CardTitle className="text-base">Недостающие категории</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2 px-5">
                {plan.shortages.map((shortage, index) => (
                  <Badge key={index} variant="destructive">
                    {shortage.category}: не хватает {shortage.missingQuantity} ({shortage.reason})
                  </Badge>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {plan.expiringSoon.length > 0 ? (
            <Card className="py-5">
              <CardHeader className="px-5"><CardTitle className="text-base">Товары в зоне риска</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2 px-5">
                {plan.expiringSoon.map((item) => (
                  <Badge key={item.inventoryItemId} variant="secondary">
                    {item.productName} · {item.daysLeft} дн.
                  </Badge>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card className="py-5">
            <CardHeader className="px-5"><CardTitle className="text-base">Предварительные наборы</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-3 px-5">
              {plan.plannedKits.length === 0 ? (
                <p className="text-sm text-muted-foreground">Из текущих остатков нельзя собрать ни одного набора.</p>
              ) : (
                plan.plannedKits.map((kit, index) => (
                  <div key={index} className="rounded-lg bg-muted/50 px-4 py-3">
                    <p className="mb-2 text-sm font-medium">Набор №{index + 1}</p>
                    <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                      {kit.items.map((item) => (
                        <li key={item.inventoryItemId}>
                          {item.productName} — {item.quantity} {item.unit} (до {new Date(item.expirationDate).toLocaleDateString("ru-RU")})
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
