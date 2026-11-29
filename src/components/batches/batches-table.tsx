"use client";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  batchStatuses,
  productCategories,
  stores,
  urgencyLevels,
} from "@/lib/constants";
import { RotateCcw } from "lucide-react";
import { useState } from "react";

type BatchRow = {
  id: string;
  productName: string;
  category: string;
  storeId: string;
  storeName?: string;
  quantity: number;
  unit: string;
  expiresAt: string;
  status: string;
  urgency: string;
  action: string;
  daysLeft: number;
};

type Filters = {
  storeId: string;
  category: string;
  urgency: string;
};

const emptyFilters: Filters = { storeId: "", category: "", urgency: "" };

function urgencyLabel(value: string): string {
  return urgencyLevels.find(level => level.value === value)?.label ?? value;
}

const actionLabels: Record<string, string> = {
  sell: "Продажа",
  manager_check: "Проверка менеджера",
  discount: "Скидка",
  donate: "Передать Фонду",
  quarantine: "Карантин",
};

function FilterSelect({
  placeholder,
  options,
  value,
  onChange,
}: {
  placeholder: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full md:w-48">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function BatchesTable({ batches }: { batches: BatchRow[] }) {
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  const visibleBatches = batches.filter(
    (batch) =>
      (!filters.storeId || batch.storeId === filters.storeId) &&
      (!filters.category || batch.category === filters.category) &&
      (!filters.urgency || batch.urgency === filters.urgency)
  );

  const hasActiveFilters = Object.values(filters).some(Boolean);
  const storeName = (storeId: string, fallback?: string) =>
    fallback ?? stores.find((store) => store.id === storeId)?.name ?? storeId;
  const categoryLabel = (value: string) =>
    productCategories.find((category) => category.value === value)?.label ?? value;
  const statusLabel = (value: string) =>
    batchStatuses.find((status) => status.value === value)?.label ?? value;
  const urgencyVariant = (value: string) => {
    if (value === "critical") return "destructive" as const;
    if (value === "risk") return "warning" as const;
    if (value === "attention") return "secondary" as const;
    return "outline" as const;
  };
  const statusVariant = (value: string) => {
    if (value === "disposed" || value === "quarantined") return "destructive" as const;
    if (value === "donated") return "success" as const;
    if (value === "reserved") return "warning" as const;
    return "secondary" as const;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <FilterSelect
          placeholder="Все магазины"
          options={stores.map((store) => ({ value: store.id, label: store.name }))}
          value={filters.storeId}
          onChange={(storeId) => setFilters((prev) => ({ ...prev, storeId }))}
        />
        <FilterSelect
          placeholder="Все категории"
          options={productCategories}
          value={filters.category}
          onChange={(category) => setFilters((prev) => ({ ...prev, category }))}
        />
        <FilterSelect
          placeholder="Любая срочность"
          options={urgencyLevels}
          value={filters.urgency}
          onChange={(urgency) => setFilters((prev) => ({ ...prev, urgency }))}
        />
        {hasActiveFilters ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFilters(emptyFilters)}
          >
            <RotateCcw className="size-4" />
            Сбросить
          </Button>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Товар</TableHead>
              <TableHead className="hidden sm:table-cell">Категория</TableHead>
              <TableHead className="hidden md:table-cell">Магазин</TableHead>
              <TableHead className="hidden sm:table-cell">Количество</TableHead>
              <TableHead className="hidden lg:table-cell">Срок до</TableHead>
              <TableHead>Срочность</TableHead>
              <TableHead>Рекомендация</TableHead>
              <TableHead>Статус</TableHead>
            </TableRow>
          </TableHeader>
          {visibleBatches.length > 0 ? (
            <TableBody>
              {visibleBatches.map((batch) => (
                <TableRow key={batch.id}>
                  <TableCell className="font-medium">{batch.productName}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {categoryLabel(batch.category)}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {storeName(batch.storeId, batch.storeName)}
                  </TableCell>
                  <TableCell className="hidden tabular-nums sm:table-cell">
                    {batch.quantity} {batch.unit}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {batch.expiresAt}
                  </TableCell>
                  <TableCell>
                    <Badge variant={urgencyVariant(batch.urgency)}>
                      {urgencyLabel(batch.urgency)}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    {actionLabels[batch.action] ?? batch.action}
                    <span className="ml-1 text-muted-foreground">· {batch.daysLeft} дн.</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(batch.status)}>
                      {statusLabel(batch.status)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          ) : (
            <TableBody>
              <TableRow>
                <TableCell colSpan={8} className="p-0">
                  <EmptyState
                    className="border-0 bg-transparent"
                    title={hasActiveFilters ? "Ничего не найдено" : "Партий пока нет"}
                    description={
                      hasActiveFilters
                        ? "По выбранным фильтрам партий нет. Попробуйте ослабить условия поиска."
                        : "Данные о партиях появятся после загрузки демо-данных в базу."
                    }
                  />
                </TableCell>
              </TableRow>
            </TableBody>
          )}
        </Table>
      </div>
    </div>
  );
}
