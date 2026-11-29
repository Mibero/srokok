import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  title: string;
  value: string;
  unit?: string;
  hint: string;
  icon: LucideIcon;
  tone?: "neutral" | "risk" | "success";
};

const toneClasses = {
  neutral: "bg-muted text-muted-foreground",
  risk: "bg-risk-muted text-risk-muted-foreground",
  success: "bg-success-muted text-success-muted-foreground",
} as const;

export function StatCard({ title, value, unit, hint, icon: Icon, tone = "neutral" }: StatCardProps) {
  return (
    <Card className="gap-4 py-5">
      <CardHeader className="px-5">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
          <div className={cn("flex size-9 items-center justify-center rounded-lg", toneClasses[tone])}>
            <Icon className="size-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-5">
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{value}</span>
          {unit ? <span className="text-sm text-muted-foreground">{unit}</span> : null}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
