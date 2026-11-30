"use client";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { charities } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { HandHeart } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type TransferBatchOption = {
  id: string;
  label: string;
  availableQuantity: number;
  unit: string;
  version: number;
};

export function TransferForm({
  batches,
}: {
  batches: TransferBatchOption[];
}) {
  const [charityId, setCharityId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKeyRef = useRef(crypto.randomUUID());
  const hasBatches = batches.length > 0;

  useEffect(() => {
    idempotencyKeyRef.current = crypto.randomUUID();
  }, [charityId, batchId, quantity]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setNotice(null);
    const amount = Number(quantity);
    if (!charityId || !batchId || !Number.isFinite(amount) || amount <= 0) {
      setNotice("Заполните организацию, партию и положительное количество.");
      return;
    }
    try {
      const response = await fetch("/api/transfers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          charityId,
          batchId,
          quantity: amount,
          idempotencyKey: idempotencyKeyRef.current,
          expectedVersion: batches.find(b => b.id === batchId)?.version ?? 1,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setNotice(data.error ?? "Не удалось создать передачу.");
        return;
      }
      setNotice("Передача зарегистрирована и попадёт в отчёт Фонда.");
      setQuantity("");
      window.location.reload();
    } catch {
      setNotice("Не удалось связаться с сервером. Попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-base">Новая передача</CardTitle>
        <CardDescription>
          Передать можно только партию со статусом «В продаже» и неистёкшим сроком годности.
          Просроченные товары передавать нельзя.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="flex flex-col gap-4 px-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="charity">Благотворительная организация</Label>
            <Select value={charityId} onValueChange={setCharityId}>
              <SelectTrigger id="charity" className="w-full">
                <SelectValue placeholder="Выберите организацию" />
              </SelectTrigger>
              <SelectContent>
                {charities.map((charity) => (
                  <SelectItem key={charity.id} value={charity.id}>
                    {charity.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="batch">Партия</Label>
            <Select
              value={batchId}
              onValueChange={setBatchId}
              disabled={!hasBatches}
            >
              <SelectTrigger id="batch" className="w-full">
                <SelectValue
                  placeholder={hasBatches ? "Выберите партию" : "Доступные партии появятся после загрузки данных"}
                />
              </SelectTrigger>
              <SelectContent>
                {batches.map((batch) => (
                  <SelectItem key={batch.id} value={batch.id}>
                    {batch.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="quantity">Количество</Label>
            <Input
              id="quantity"
              type="number"
              min="0"
              step="0.001"
              placeholder="Например, 5"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              disabled={!hasBatches}
            />
          </div>
          {notice ? (
            <p className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
              {notice}
            </p>
          ) : null}
        </CardContent>
        <CardFooter className="justify-between px-5">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <HandHeart className="size-4" />
            Передача попадает в прозрачный журнал отчётности фонда
          </p>
          <Button type="submit" disabled={!hasBatches || submitting}>
            {submitting ? "Отправка…" : "Передать"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

export type TransferRequestRow = {
  id: string;
  productName: string;
  charityName: string;
  quantity: number;
  status: string;
  transferredAt: string;
};

export function TransferRequests({ rows }: { rows: TransferRequestRow[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        className="border bg-card py-10"
        title="Запросов пока нет"
        description="Запросы и подтверждённые передачи появятся после загрузки демо-данных."
        hint="Каждая передача проверяется детерминированным кодом: срок годности, статус партии и остаток количества."
      />
    );
  }
  const statusLabel: Record<string, string> = {
    requested: "Запрошена",
    confirmed: "Подтверждена",
    completed: "Завершена",
    disputed: "На проверке",
    cancelled: "Отменена",
    rejected: "Отклонена",
  };
  const statusVariant: Record<string, "success" | "destructive" | "secondary"> = {
    completed: "success",
    disputed: "destructive",
    cancelled: "destructive",
    rejected: "destructive",
  };
  return (
    <div className="flex flex-col gap-2">
      {rows.map(row => (
        <div
          key={row.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-4 py-3 text-sm"
        >
          <div className="flex flex-col">
            <span className="font-medium">{row.productName}</span>
            <span className="text-muted-foreground">
              {row.charityName} · {row.quantity} ед. · {row.transferredAt}
            </span>
          </div>
          <Badge variant={statusVariant[row.status] ?? "secondary"}>
            {statusLabel[row.status] ?? row.status}
          </Badge>
        </div>
      ))}
    </div>
  );
}
