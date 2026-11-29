import { cn } from "@/lib/utils";
import { Leaf } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  description: string;
  hint?: string;
  className?: string;
  children?: ReactNode;
};

export function EmptyState({ title, description, hint, className, children }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted/40 px-6 py-16 text-center",
        className
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-success-muted">
        <Leaf className="size-5 text-success-muted-foreground" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{title}</p>
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      </div>
      {hint ? (
        <p className="max-w-md text-xs text-muted-foreground/80">{hint}</p>
      ) : null}
      {children}
    </div>
  );
}
