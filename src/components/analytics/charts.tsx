"use client";

import { EmptyState } from "@/components/empty-state";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type CategoryWasteRow = {
  category: string;
  disposedKg: number;
};

type DynamicsRow = {
  period: string;
  disposedKg: number;
  donatedKg: number;
};

const axisTickProps = {
  fill: "var(--muted-foreground)",
  fontSize: 12,
} as const;

const tooltipStyle = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-lg)",
  fontSize: 13,
  color: "var(--foreground)",
} as const;

function formatKg(value: number) {
  return `${new Intl.NumberFormat("ru-RU").format(value)} кг`;
}

function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-sm text-foreground">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block size-2.5 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function WasteByCategoryChart({ data }: { data: CategoryWasteRow[] }) {
  if (data.length === 0) {
    return (
      <EmptyState
        className="border-0 bg-transparent py-10"
        title="Данных о списаниях пока нет"
        description="Диаграмма заполнится после загрузки партий и учёта списаний за период."
      />
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="category" tickLine={false} axisLine={false} tick={axisTickProps} />
        <YAxis tickLine={false} axisLine={false} tick={axisTickProps} width={48} />
        <Tooltip
          cursor={{ fill: "var(--muted)" }}
          contentStyle={tooltipStyle}
          formatter={(value) => [formatKg(Number(value)), "Списано"]}
        />
        <Bar dataKey="disposedKg" fill="var(--chart-bars)" radius={[4, 4, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DynamicsChart({ data }: { data: DynamicsRow[] }) {
  if (data.length === 0) {
    return (
      <EmptyState
        className="border-0 bg-transparent py-10"
        title="Данных о динамике пока нет"
        description="Линии динамики появятся после загрузки партий: списания и передачи НКО по неделям."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ChartLegend
        items={[
          { label: "Списано", color: "var(--chart-waste)" },
          { label: "Передано НКО", color: "var(--chart-charity)" },
        ]}
      />
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="period" tickLine={false} axisLine={false} tick={axisTickProps} />
          <YAxis tickLine={false} axisLine={false} tick={axisTickProps} width={48} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatKg(Number(value))} />
          <Line
            type="monotone"
            dataKey="disposedKg"
            name="Списано"
            stroke="var(--chart-waste)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="donatedKg"
            name="Передано НКО"
            stroke="var(--chart-charity)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
