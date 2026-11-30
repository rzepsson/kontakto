import { cn } from "@/lib/cn";
import type { FunnelCounts } from "@/lib/dal/dashboard";
import { barRatio, formatShare, sourceShares } from "@/lib/dashboard";
import { LEAD_SOURCES, SOURCE_LABEL, STATUS_LABEL, type LeadSource, type LeadStatus } from "@/lib/leads";

// Wykresy to zwykłe paski z CSS: cztery wiersze nie potrzebują biblioteki do wykresów.
// Liczby obok pasków są tekstem, więc czytnik ekranu dostaje to samo co oko.

const FUNNEL_STAGES = [
  { key: "created", status: "new", bar: "bg-status-new-fg" },
  { key: "contact", status: "contact", bar: "bg-status-contact-fg" },
  { key: "offer", status: "offer", bar: "bg-status-offer-fg" },
  { key: "won", status: "won", bar: "bg-status-won-fg" },
] as const satisfies readonly { key: keyof FunnelCounts; status: LeadStatus; bar: string }[];

export function Funnel({ funnel, periodLabel }: { funnel: FunnelCounts; periodLabel: string }) {
  // Paski i procenty liczymy od największego etapu. Zwykle to „Nowy”, jak w projekcie, ale lejek pokazuje
  // ruch w okresie: w spokojnym tygodniu do kontaktu może przejść więcej starszych leadów, niż przyszło nowych,
  // a „300%” wyglądałoby na błąd.
  const max = Math.max(...FUNNEL_STAGES.map(({ key }) => funnel[key]));

  return (
    <ChartCard title={`Lejek sprzedaży (${periodLabel})`} className="flex-1">
      <ul className="flex flex-col gap-3.5">
        {FUNNEL_STAGES.map(({ key, status, bar }) => (
          <li key={key} className="flex items-center gap-3">
            <span className="w-17.5 shrink-0 text-small text-fg-secondary">{STATUS_LABEL[status]}</span>
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <Bar ratio={barRatio(funnel[key], max)} reserve="6rem" className={cn("h-5.5 rounded-sm", bar)} />
              <span className="text-label whitespace-nowrap tabular-nums">
                {funnel[key]}
                {max > 0 && (
                  <>
                    <span className="mx-1.5">·</span>
                    {formatShare(funnel[key], max)}
                  </>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

export function Sources({ sources, periodLabel }: { sources: Record<LeadSource, number>; periodLabel: string }) {
  const shares = sourceShares(sources);
  const max = Math.max(...LEAD_SOURCES.map((source) => shares[source]));

  return (
    <ChartCard title={`Skąd przychodzą leady (${periodLabel})`} className="lg:w-95 lg:shrink-0">
      {max === 0 ? (
        <p className="text-small text-fg-muted">Brak nowych leadów w tym okresie.</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {/* Stała kolejność źródeł, a nie od największego: przy zmianie okresu łatwiej porównać. */}
          {LEAD_SOURCES.map((source) => (
            <li key={source} className="flex items-center gap-2.5">
              <span className="w-20 shrink-0 text-small text-fg-secondary">{SOURCE_LABEL[source]}</span>
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <Bar ratio={barRatio(shares[source], max)} reserve="3.5rem" className="h-2.5 rounded-full bg-brand" />
                <span className="text-label tabular-nums" title={`${sources[source]} leadów`}>
                  {shares[source]}%
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

function ChartCard({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("flex flex-col gap-3.5 rounded-lg border border-border px-4 pt-4 pb-4.5", className)}>
      <h2 className="text-h3">{title}</h2>
      {children}
    </section>
  );
}

// `reserve` to miejsce na liczbę za paskiem: najdłuższy pasek kończy się tak, żeby podpis się zmieścił.
function Bar({ ratio, reserve, className }: { ratio: number; reserve: string; className: string }) {
  if (ratio === 0) return null;
  return <span aria-hidden className={cn("shrink-0", className)} style={{ width: `calc((100% - ${reserve}) * ${ratio})` }} />;
}
