import { MobileNav } from "@/components/layout/mobile-nav";
import { NavLinks } from "@/components/layout/nav-links";
import type { ReactNode } from "react";

function Brand({ className }: { className?: string }) {
  return (
    <div className={className}>
      <p className="text-base font-semibold tracking-tight">СрокОк</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Управление сроками годности
      </p>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r bg-card px-4 py-6 md:flex">
        <div className="flex flex-col gap-8">
          <Brand className="px-2" />
          <NavLinks />
        </div>
        <p className="px-2 text-xs leading-5 text-muted-foreground">
          Демонстрационный проект для конкурса X5 «Вайбкодинг добрых дел».
          Данные синтетические.
        </p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-card px-4 py-3 md:hidden">
          <MobileNav />
          <p className="text-base font-semibold tracking-tight">СрокОк</p>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
