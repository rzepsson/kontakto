import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { getDashboard, type DashboardData } from "@/lib/dal/dashboard";
import { getCurrentUser } from "@/lib/dal/user";
import {
  conversionRate,
  describeConversionChange,
  describeCountChange,
  formatConversion,
  PERIOD_INFO,
  periodRange,
  pluralPl,
  type DashboardPeriod,
  type Trend,
} from "@/lib/dashboard";
import { formatPln } from "@/lib/leads";
import { viewHref } from "../leady/views";
import { Funnel, Sources } from "./charts";
import { periodFromParam } from "./params";
import { TeamTable } from "./team-table";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      {/* Liczby zależą od sesji (szef widzi zespół, handlowiec siebie) i okresu w adresie. */}
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  const period = periodFromParam((await searchParams).okres);
  // Najpierw sesja: dopiero po niej Next wie, że strona renderuje się na żądanie, i pozwala czytać zegar.
  // getDashboard i tak potrzebuje użytkownika, a `cache` w getCurrentUser sprawia, że sesja czytana jest raz.
  const user = await getCurrentUser();
  const data = await getDashboard(periodRange(period, new Date()));
  const { label } = PERIOD_INFO[period];

  return (
    <div className="flex flex-col gap-4 p-6">
      <Kpis data={data} period={period} isManager={user.role === "manager"} />
      <div className="flex flex-col gap-4 lg:flex-row">
        <Funnel funnel={data.funnel} periodLabel={label} />
        <Sources sources={data.sources} periodLabel={label} />
      </div>
      {data.team && <TeamTable team={data.team} periodLabel={label} />}
    </div>
  );
}

// Szkielet w tym samym układzie co gotowe karty, żeby po wczytaniu liczb nic nie przeskakiwało.
// Tabeli zespołu nie udajemy: handlowiec jej nie ma, a pojawia się pod wykresami, więc niczego nie przesuwa.
function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-6" aria-busy>
      <p className="sr-only">Wczytuję dashboard…</p>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex h-27 flex-col gap-3 rounded-lg border border-border px-4 py-3.5">
            <SkeletonLine className="h-3.5 w-28" />
            <SkeletonLine className="h-7 w-20" />
            <SkeletonLine className="h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="flex h-50 flex-1 flex-col gap-4 rounded-lg border border-border p-4">
          <SkeletonLine className="h-4 w-44" />
          {["w-3/4", "w-1/2", "w-1/4", "w-1/8"].map((width) => (
            <SkeletonLine key={width} className={cn("h-5.5", width)} />
          ))}
        </div>
        <div className="flex h-50 flex-col gap-4 rounded-lg border border-border p-4 lg:w-95 lg:shrink-0">
          <SkeletonLine className="h-4 w-52" />
          {["w-2/3", "w-1/4", "w-1/5", "w-1/8"].map((width) => (
            <SkeletonLine key={width} className={cn("h-2.5", width)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SkeletonLine({ className }: { className: string }) {
  return <span aria-hidden className={cn("block rounded-sm bg-subtle motion-safe:animate-pulse", className)} />;
}

const TREND_CLASS: Record<Trend, string> = {
  up: "text-fg-brand",
  down: "text-fg-danger",
  flat: "text-fg-muted",
};

function Kpis({ data, period, isManager }: { data: DashboardData; period: DashboardPeriod; isManager: boolean }) {
  const { funnel, previousFunnel, offers, overdue } = data;
  const { label } = PERIOD_INFO[period];

  const newLeadsChange = describeCountChange(funnel.created, previousFunnel.created, period);
  const conversion = conversionRate(funnel.won, funnel.created);
  const conversionChange = describeConversionChange(conversion, conversionRate(previousFunnel.won, previousFunnel.created));

  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <KpiCard label={`Nowe leady (${label})`} value={funnel.created}>
        <span className={TREND_CLASS[newLeadsChange.trend]}>{newLeadsChange.text}</span>
      </KpiCard>

      {/* Umowy podpisane w okresie przez nowe leady z tego okresu. To ruch w okresie, a nie losy konkretnych
          leadów: umowa z leadem sprzed miesiąca też się liczy, inaczej przy „7 dni” konwersja byłaby prawie zawsze 0. */}
      <KpiCard label={`Konwersja na umowę (${label})`} value={formatConversion(conversion)}>
        {conversionChange ? (
          <span className={TREND_CLASS[conversionChange.trend]}>{conversionChange.text}</span>
        ) : (
          <span className="text-fg-muted">
            {conversion === null ? "Brak nowych leadów w tym okresie" : "Brak danych do porównania"}
          </span>
        )}
      </KpiCard>

      <KpiCard label="Oferty w toku" value={formatPln(offers.total)}>
        <span className="text-fg-muted">{describeOffers(offers)}</span>
      </KpiCard>

      <KpiCard label="Zaległe kontakty" value={overdue.total} danger={overdue.total > 0}>
        {overdue.total === 0 ? (
          <span className="text-fg-muted">Wszystko na bieżąco</span>
        ) : isManager ? (
          <OverdueByOwner byOwner={overdue.byOwner} />
        ) : (
          <Link href={viewHref("zalegle")} className="text-fg-danger hover:underline">
            Pokaż zaległe
          </Link>
        )}
      </KpiCard>
    </div>
  );
}

function KpiCard({
  label,
  value,
  danger = false,
  children,
}: {
  label: string;
  value: React.ReactNode;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-border bg-surface px-4 py-3.5">
      <h2 className="truncate text-small text-fg-muted">{label}</h2>
      <p className={cn("text-kpi tabular-nums", danger && "text-fg-danger")}>{value}</p>
      <p className="truncate text-caption">{children}</p>
    </section>
  );
}

function describeOffers({ count, total, priced }: DashboardData["offers"]) {
  if (count === 0) return "Brak otwartych ofert";
  const offers = `${count} ${pluralPl(count, "oferta", "oferty", "ofert")}`;
  // Średnią liczymy tylko z ofert z wpisaną kwotą, inaczej puste kwoty zaniżałyby ją jak zera.
  return priced > 0 ? `${offers} · śr. ${formatPln(Math.round(total / priced))}` : `${offers}, bez kwot`;
}

function OverdueByOwner({ byOwner }: { byOwner: DashboardData["overdue"]["byOwner"] }) {
  const text = byOwner.map(({ name, count }) => `${name ?? "Nieprzypisane"} ${count}`).join(" · ");
  return (
    <Link href={viewHref("zalegle")} title={text} className="text-fg-danger hover:underline">
      {text}
    </Link>
  );
}
