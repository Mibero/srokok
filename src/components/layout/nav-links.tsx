"use client";

import { cn } from "@/lib/utils";
import {
  Boxes,
  ChartLine,
  ChartNoAxesCombined,
  ClipboardList,
  HandHeart,
  LayoutDashboard,
  Package,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const navItems = [
  { href: "/", label: "Дашборд", icon: LayoutDashboard },
  { href: "/batches", label: "Партии", icon: Package },
  { href: "/charity", label: "Передача НКО", icon: HandHeart },
  { href: "/foundation/inventory", label: "Склад Фонда", icon: Boxes },
  { href: "/foundation/kits/planner", label: "Планировщик", icon: ClipboardList },
  { href: "/foundation/report", label: "Отчёт Фонду", icon: ChartNoAxesCombined },
  { href: "/analytics", label: "Аналитика", icon: ChartLine },
] as const;

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {navItems.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
