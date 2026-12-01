"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import { DASHBOARD_PERIODS, PERIOD_INFO, type DashboardPeriod } from "@/lib/dashboard";
import { periodFromParam, periodHref } from "./params";

// Klient, bo chipy stoją w layoucie, który przy zmianie okresu się nie renderuje od nowa.
// Aktywny chip czytamy więc z adresu w przeglądarce: zmienia się od razu po kliknięciu,
// zanim serwer dośle nowe liczby.
export function PeriodNav() {
  return <PeriodChips current={periodFromParam(useSearchParams().get("okres") ?? undefined)} />;
}

/** Same chipy. Bez `current` żaden nie jest zaznaczony (zastępstwo, zanim znany jest adres). */
export function PeriodChips({ current }: { current?: DashboardPeriod }) {
  return (
    <nav aria-label="Okres" className="ml-auto flex items-center gap-1.5">
      {DASHBOARD_PERIODS.map((period) => (
        <Link
          key={period}
          href={periodHref(period)}
          aria-current={period === current ? "page" : undefined}
          className={cn(
            "flex h-7 items-center rounded-md border px-2.5 text-label whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
            period === current
              ? "border-brand bg-brand-subtle text-fg-brand"
              : "border-border bg-surface text-fg-secondary hover:bg-hover",
          )}
        >
          {PERIOD_INFO[period].chip}
        </Link>
      ))}
    </nav>
  );
}
