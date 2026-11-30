"use client";

import { AdvisorPanel } from "@/components/analytics/advisor-panel";
import { Button } from "@/components/ui/button";
import type { AdvisorResult } from "@/lib/ai-advisor";
import { Sparkles } from "lucide-react";
import { useState } from "react";

type Aggregate = { category: string; quantity: number; daysLeft: number };

export function AdvisorButton({ aggregates }: { aggregates: Aggregate[] }) {
  const [advice, setAdvice] = useState<AdvisorResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestAdvice = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analytics/advice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ aggregates }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Не удалось получить рекомендацию.");
        return;
      }
      setAdvice(data.advice);
    } catch {
      setError("Не удалось получить рекомендацию.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-6">
      <Button onClick={requestAdvice} disabled={loading} variant="outline">
        <Sparkles className="size-4" />
        {loading ? "Запрос…" : "Объяснить ситуацию"}
      </Button>
      {error ? <p className="mt-2 text-sm text-muted-foreground">{error}</p> : null}
      <AdvisorPanel advice={advice} />
    </div>
  );
}
