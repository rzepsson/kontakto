import { CalendarCheck, List } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { buttonClassName } from "@/components/ui/button";
import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";
import { StateMessage } from "@/components/ui/state-message";
import { cn } from "@/lib/cn";
import { pluralPl } from "@/lib/dashboard";
import { getLeadCounts, getLeads, getNewLeadCount, type LeadListItem } from "@/lib/dal/leads";
import { getCurrentUser } from "@/lib/dal/user";
import { TIME_ZONE } from "@/lib/dates";
import { LeadCard } from "../leady/lead-card";
import { viewHref } from "../leady/views";

export const metadata: Metadata = {
  title: "Mój dzień",
};

const dayFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" });

// Ekran startowy na telefonie (Figma: M01): co trzeba dziś zrobić, bez tabel i wykresów.
// Na komputerze tę rolę pełni dashboard, ale adres działa i tam, więc treść ma ograniczoną szerokość.
export default function TodayPage() {
  return (
    <main className="min-h-0 flex-1 overflow-auto bg-hover">
      <div className="mx-auto flex w-full max-w-180 flex-col gap-4 px-4 pt-6 pb-8">
        <ErrorBoundary
          as="h1"
          title="Nie udało się wczytać Twojego dnia"
          text="Serwer nie odpowiada. Sprawdź połączenie i spróbuj ponownie. Twoje dane są bezpieczne."
          className="py-16"
        >
          <Suspense fallback={<TodaySkeleton />}>
            <MyDay />
          </Suspense>
        </ErrorBoundary>
      </div>
    </main>
  );
}

async function MyDay() {
  const [user, counts, newCount, overdue, today] = await Promise.all([
    getCurrentUser(),
    getLeadCounts(),
    getNewLeadCount(),
    getLeads({ view: "overdue" }),
    getLeads({ view: "today" }),
  ]);
  const isManager = user.role === "manager";
  const now = new Date();
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <header className="flex flex-col gap-0.5">
        <p className="text-caption text-fg-muted">
          {dayFormat.format(now)}
          {/* Szef widzi tu leady całego zespołu, handlowiec tylko swoje (lib/dal/leads.ts). */}
          {isManager && " · cały zespół"}
        </p>
        <h1 className="text-h1">Dzień dobry, {firstName}</h1>
      </header>

      <dl className="grid grid-cols-3 gap-2">
        <Tile value={counts.today} label="do kontaktu dziś" className="text-fg-accent" />
        <Tile
          value={counts.overdue}
          label={pluralPl(counts.overdue, "zaległy", "zaległe", "zaległych")}
          className={counts.overdue > 0 ? "text-fg-danger" : undefined}
        />
        <Tile value={newCount} label={pluralPl(newCount, "nowy lead", "nowe leady", "nowych leadów")} />
      </dl>

      {overdue.items.length === 0 && today.items.length === 0 ? (
        <StateMessage
          icon={CalendarCheck}
          title="Na dziś wszystko zrobione"
          className="py-12"
          action={
            <Link href="/leady" className={buttonClassName({ variant: "secondary" })}>
              <List aria-hidden />
              Pokaż wszystkie leady
            </Link>
          }
        >
          Nie ma zaległych kontaktów ani terminów na dziś.
        </StateMessage>
      ) : (
        <>
          <Section
            title="Zaległe"
            titleClassName="text-fg-danger"
            leads={overdue.items}
            more={overdue.hasMore ? { href: viewHref("zalegle"), count: counts.overdue } : undefined}
            showOwner={isManager}
            now={now}
          />
          <Section
            title="Dziś"
            titleClassName="text-fg-accent"
            leads={today.items}
            more={today.hasMore ? { href: viewHref("dzis"), count: counts.today } : undefined}
            showOwner={isManager}
            now={now}
          />
        </>
      )}
    </>
  );
}

function Tile({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <div className="flex flex-col-reverse gap-0.5 rounded-lg border border-border bg-surface px-3 py-2.5 shadow-sm">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className={cn("text-h2 tabular-nums", className)}>{value}</dd>
    </div>
  );
}

function Section({
  title,
  titleClassName,
  leads,
  more,
  showOwner,
  now,
}: {
  title: string;
  titleClassName: string;
  leads: LeadListItem[];
  /** Gdy leadów jest więcej niż jedna strona listy, link do pełnego widoku. */
  more?: { href: string; count: number };
  showOwner: boolean;
  now: Date;
}) {
  if (leads.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h2 className={cn("text-label", titleClassName)}>{title}</h2>
      <ul className="flex flex-col gap-2.5">
        {leads.map((lead) => (
          <li key={lead.id}>
            <LeadCard lead={lead} showOwner={showOwner} now={now} />
          </li>
        ))}
      </ul>
      {more && (
        <Link href={more.href} className={buttonClassName({ variant: "secondary", className: "self-center" })}>
          Pokaż wszystkie ({more.count})
        </Link>
      )}
    </section>
  );
}

function TodaySkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-4">
      <LoadingLabel>Wczytuję Twój dzień…</LoadingLabel>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-6 w-52" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((tile) => (
          <Skeleton key={tile} className="h-16 rounded-lg" />
        ))}
      </div>
      <Skeleton className="mt-1 h-3.5 w-16" />
      {[0, 1, 2].map((card) => (
        <Skeleton key={card} className="h-31.5 rounded-lg" />
      ))}
    </div>
  );
}
