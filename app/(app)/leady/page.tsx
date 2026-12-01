import {
  ArrowLeft,
  Calendar,
  CalendarCheck,
  CircleCheck,
  FileX,
  Inbox,
  List,
  MapPin,
  Phone,
  Search,
  SearchX,
  SquareKanban,
  Sun,
  Upload,
  UserCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { Avatar } from "@/components/ui/avatar";
import { buttonClassName } from "@/components/ui/button";
import { CountBadge } from "@/components/ui/count-badge";
import { StateMessage } from "@/components/ui/state-message";
import { cn } from "@/lib/cn";
import {
  getLeadCounts,
  getLeads,
  LEADS_PAGE_SIZE,
  type LeadCounts,
  type LeadListItem,
  type LeadView,
} from "@/lib/dal/leads";
import { canImport } from "@/lib/dal/import";
import { getAssignableUsers } from "@/lib/dal/lead";
import { getCurrentUser } from "@/lib/dal/user";
import { pluralPl } from "@/lib/dashboard";
import { SOURCE_LABEL } from "@/lib/leads";
import { NewLeadPanel } from "../_new-lead/new-lead-panel";
import { LeadCard } from "./lead-card";
import { LeadsListSkeleton } from "./list-skeleton";
import { NextContact } from "./next-contact";
import { StatusBadge } from "./status-badge";
import { emptyListState, pageFromParam, viewFromParam, viewHref, VIEWS, type EmptyListState } from "./views";

export const metadata: Metadata = {
  title: "Leady",
};

export default function LeadsPage({ searchParams }: PageProps<"/leady">) {
  return (
    // `relative`, bo na telefonie pływający „Dodaj lead” trzyma się dolnej krawędzi listy.
    <main className="relative flex min-h-0 flex-1 flex-col max-md:bg-hover">
      {/* Na telefonie nagłówek jak w Figmie (M02): licznik nad dużym tytułem, a „Dodaj lead” pływa nad listą. */}
      <header className="flex shrink-0 flex-col gap-0.5 px-4 pt-6 pb-3 md:hidden">
        <Suspense fallback={<span className="h-4" />}>
          <MobileTotal />
        </Suspense>
        <h1 className="text-h1">Leady</h1>
      </header>
      <header className="flex h-13 shrink-0 items-center gap-2.5 border-b border-border px-5 max-md:hidden">
        <List aria-hidden className="size-5 text-fg-secondary" />
        <h1 className="text-h2">Leady</h1>
        <Suspense>
          <TotalCount />
        </Suspense>
        <div className="ml-auto flex items-center gap-2">
          <Suspense>
            <ImportLink />
          </Suspense>
          <Suspense>
            <AddLead />
          </Suspense>
        </div>
      </header>

      {/* Lista zależy od sesji i parametrów adresu, więc renderuje się przy każdym żądaniu.
          Gdy się nie wczyta, nagłówek z „Dodaj lead” zostaje, a błąd zajmuje tylko miejsce listy. */}
      <ErrorBoundary
        as="h2"
        title="Nie udało się wczytać leadów"
        text="Serwer nie odpowiada. Sprawdź połączenie i spróbuj ponownie. Twoje dane są bezpieczne."
        className="flex-1"
      >
        <Suspense fallback={<LeadsListSkeleton />}>
          <LeadsList searchParams={searchParams} />
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}

// Szef wybiera w formularzu handlowca, handlowiec dodaje leady tylko dla siebie.
async function AddLead() {
  const user = await getCurrentUser();
  return <NewLeadPanel assignable={user.role === "manager" ? await getAssignableUsers() : null} />;
}

async function ImportLink() {
  if (!(await canImport())) return null;
  return (
    <Link href="/import" className={buttonClassName({ variant: "secondary" })}>
      <Upload aria-hidden />
      Importuj
    </Link>
  );
}

async function MobileTotal() {
  const [{ all }, user] = await Promise.all([getLeadCounts(), getCurrentUser()]);
  const label =
    user.role === "manager"
      ? `${pluralPl(all, "lead", "leady", "leadów")} w zespole`
      : pluralPl(all, "Twój lead", "Twoje leady", "Twoich leadów");
  return (
    <p className="text-caption text-fg-muted">
      <span className="tabular-nums">{all}</span> {label}
    </p>
  );
}

async function TotalCount() {
  const { all } = await getLeadCounts();
  return <span className="text-body text-fg-muted tabular-nums">{all}</span>;
}

async function LeadsList({ searchParams }: Pick<PageProps<"/leady">, "searchParams">) {
  const params = await searchParams;
  const view = viewFromParam(params.widok);
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const page = pageFromParam(params.strona);

  const [user, counts, { items, hasMore }] = await Promise.all([
    getCurrentUser(),
    getLeadCounts(),
    getLeads({ view, query, page }),
  ]);
  const isManager = user.role === "manager";
  const viewParam = VIEWS.find((item) => item.view === view)?.param ?? null;
  const paginated = page > 1 || hasMore;
  const now = new Date();

  return (
    <>
      <Toolbar view={view} query={query} counts={counts} isManager={isManager} />
      <div className="min-h-0 flex-1 overflow-auto">
        {items.length === 0 ? (
          <EmptyList state={emptyListState({ view, query, page, isManager })} />
        ) : (
          <>
            <div className="max-md:hidden">
              <LeadsTable leads={items} showOwner={isManager} now={now} />
            </div>
            {/* Tabela nie mieści się na telefonie, więc tam ci sami leadzi idą jako karty (Figma: M02).
                Dolny margines zostawia miejsce na pływający przycisk, żeby nie zasłaniał ostatniej karty. */}
            <ul className="flex flex-col gap-2.5 px-4 pb-20 md:hidden">
              {items.map((lead) => (
                <li key={lead.id}>
                  <LeadCard lead={lead} showOwner={isManager} now={now} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className={cn("absolute right-4 md:hidden", paginated ? "bottom-16" : "bottom-4")}>
        <NewLeadPanel assignable={isManager ? await getAssignableUsers() : null} floating />
      </div>
      {paginated && (
        <Pagination
          page={page}
          shown={items.length}
          // Przy wyszukiwaniu nie znamy łącznej liczby wyników (nie liczymy ich osobnym zapytaniem).
          total={query ? undefined : counts[view]}
          hasMore={hasMore}
          href={(target) => viewHref(viewParam, query, target)}
        />
      )}
    </>
  );
}

function Pagination({
  page,
  shown,
  total,
  hasMore,
  href,
}: {
  page: number;
  shown: number;
  total?: number;
  hasMore: boolean;
  href: (page: number) => string;
}) {
  const from = (page - 1) * LEADS_PAGE_SIZE + 1;
  const to = from + shown - 1;

  return (
    <nav aria-label="Strony" className="flex h-12 shrink-0 items-center gap-2 border-t border-border px-5">
      <p className="mr-auto text-small text-fg-muted tabular-nums">
        {shown > 0 ? `${from}–${to}` : "Brak wyników"}
        {total !== undefined && ` z ${total}`}
      </p>
      <PageLink href={page > 1 ? href(page - 1) : undefined}>Poprzednia</PageLink>
      <PageLink href={hasMore ? href(page + 1) : undefined}>Następna</PageLink>
    </nav>
  );
}

function PageLink({ href, children }: { href?: string; children: React.ReactNode }) {
  const className = "flex h-7 items-center rounded-md border px-2.5 text-label";
  if (!href) {
    return (
      <span aria-disabled className={cn(className, "border-transparent bg-subtle text-fg-muted")}>
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className={cn(
        className,
        "border-border-strong bg-surface text-fg shadow-sm outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25",
      )}
    >
      {children}
    </Link>
  );
}

function Toolbar({
  view,
  query,
  counts,
  isManager,
}: {
  view: LeadView;
  query: string;
  counts: LeadCounts;
  isManager: boolean;
}) {
  const currentParam = VIEWS.find((item) => item.view === view)?.param;

  return (
    // Na telefonie wyszukiwarka idzie na górę na całą szerokość, a widoki przewijają się w poziomie (Figma: M02).
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-5 py-2.5 max-md:flex-col max-md:flex-nowrap max-md:items-stretch max-md:gap-3 max-md:border-b-0 max-md:px-4 max-md:pt-0 max-md:pb-3">
      <nav
        aria-label="Widoki"
        className="flex flex-wrap gap-2 max-md:-mx-4 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4 max-md:[scrollbar-width:none]"
      >
        {VIEWS.filter((item) => isManager || !item.managerOnly).map((item) => {
          const active = item.view === view;
          return (
            <Link
              key={item.view}
              href={viewHref(item.param, query)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-7.5 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-body transition-colors",
                "outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
                active
                  ? "border-brand bg-brand-subtle text-fg-brand"
                  : "border-border bg-surface text-fg-secondary hover:bg-hover",
              )}
            >
              {item.shortLabel ? (
                <>
                  <span className="md:hidden">{item.shortLabel}</span>
                  <span className="max-md:hidden">{item.label}</span>
                </>
              ) : (
                item.label
              )}
              <CountBadge count={counts[item.view]} tone={active ? "brand" : "neutral"} />
            </Link>
          );
        })}
      </nav>

      {/* next/form: zwykły formularz GET, ale bez przeładowania strony. Enter szuka. */}
      <Form action="/leady" role="search" className="ml-auto w-70 max-md:order-first max-md:ml-0 max-md:w-full">
        {currentParam && <input type="hidden" name="widok" value={currentParam} />}
        <label className="relative block">
          <span className="sr-only">Szukaj leadów</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" />
          <input
            // `key` odświeża pole przy zmianie adresu; samo defaultValue zostawiłoby starą frazę.
            key={query}
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Szukaj: nazwisko, telefon, miasto…"
            className="h-9 w-full rounded-md border border-border-strong bg-surface pr-3 pl-9 text-body shadow-sm outline-none placeholder:text-fg-muted focus:border-border-focus focus:ring-3 focus:ring-brand/20"
          />
        </label>
      </Form>
    </div>
  );
}

// Szerokości kolumn z Figmy (ramka D01, komponent LeadTableHeader).
const COLUMNS: { key: string; label: string; icon: LucideIcon; width: number; ownerOnly?: boolean }[] = [
  { key: "lead", label: "Lead", icon: Users, width: 232 },
  { key: "status", label: "Status", icon: SquareKanban, width: 120 },
  { key: "next", label: "Następny kontakt", icon: Calendar, width: 156 },
  { key: "interest", label: "Zainteresowanie", icon: Sun, width: 140 },
  { key: "phone", label: "Telefon", icon: Phone, width: 136 },
  { key: "city", label: "Miejscowość", icon: MapPin, width: 124 },
  { key: "owner", label: "Handlowiec", icon: Users, width: 150, ownerOnly: true },
  { key: "source", label: "Źródło", icon: List, width: 104 },
];

const cell = "h-9 border-r border-b border-border px-2 last:border-r-0";

const EMPTY_ICON: Record<EmptyListState["kind"], LucideIcon> = {
  page: FileX,
  search: SearchX,
  today: CalendarCheck,
  overdue: CircleCheck,
  unassigned: UserCheck,
  all: Inbox,
};

// Przyciski w stanach z Figmy zawsze mają ikonę: X przy czyszczeniu, strzałkę przy powrocie.
const ACTION_ICON: Record<EmptyListState["kind"], LucideIcon> = {
  page: ArrowLeft,
  search: X,
  today: List,
  overdue: List,
  unassigned: List,
  all: List,
};

function EmptyList({ state }: { state: EmptyListState }) {
  const ActionIcon = ACTION_ICON[state.kind];
  return (
    <StateMessage
      icon={EMPTY_ICON[state.kind]}
      title={state.title}
      className="h-full"
      action={
        state.action && (
          <Link href={state.action.href} className={buttonClassName({ variant: "secondary" })}>
            <ActionIcon aria-hidden />
            {state.action.label}
          </Link>
        )
      }
    >
      {state.text}
    </StateMessage>
  );
}

function LeadsTable({ leads, showOwner, now }: { leads: LeadListItem[]; showOwner: boolean; now: Date }) {
  const columns = COLUMNS.filter((column) => showOwner || !column.ownerOnly);

  return (
    <table className="w-full min-w-max table-fixed border-separate border-spacing-0 text-body">
      <colgroup>
        {columns.map((column) => (
          <col key={column.key} style={{ width: column.width }} />
        ))}
      </colgroup>
      <thead className="sticky top-0 z-10 bg-surface">
        <tr>
          {columns.map(({ key, label, icon: Icon }) => (
            <th key={key} scope="col" className={cn(cell, "h-8.5 text-left text-small font-normal text-fg-muted")}>
              <span className="flex items-center gap-1.5">
                <Icon aria-hidden className="size-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {leads.map((lead) => (
          <tr key={lead.id} className="hover:bg-hover">
            <td className={cell}>
              <span className="flex items-center gap-1.5">
                <Avatar name={lead.name} />
                <Link href={`/leady/${lead.id}`} className="truncate font-medium outline-none hover:underline focus-visible:underline">
                  {lead.name}
                </Link>
              </span>
            </td>
            <td className={cell}>
              <StatusBadge status={lead.status} />
            </td>
            <td className={cell}>
              <NextContact at={lead.nextContactAt} status={lead.status} now={now} />
            </td>
            <td className={cn(cell, "truncate")}>{lead.interest ?? "—"}</td>
            <td className={cn(cell, "truncate tabular-nums")}>
              <a href={`tel:${lead.phone.replace(/\s/g, "")}`} className="hover:underline">
                {lead.phone}
              </a>
            </td>
            <td className={cn(cell, "truncate")}>{lead.city ?? "—"}</td>
            {showOwner && (
              <td className={cell}>
                <span className="flex items-center gap-1.5">
                  <Avatar name={lead.owner?.name} size="sm" />
                  <span className={cn("truncate", !lead.owner && "text-fg-muted")}>
                    {lead.owner?.name ?? "Nieprzypisany"}
                  </span>
                </span>
              </td>
            )}
            <td className={cn(cell, "truncate text-fg-muted")}>{SOURCE_LABEL[lead.source]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
