import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  FileText,
  List,
  Lock,
  Mail,
  MoreHorizontal,
  Phone,
  SquareKanban,
  UserPlus,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/ui/avatar";
import { buttonClassName } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";
import { StateMessage } from "@/components/ui/state-message";
import { daysFrom, formatDate, formatRelativeDateTime } from "@/lib/dates";
import { getAssignableUsers, getLead, getLeadActivity, type LeadActivityItem, type LeadDetails } from "@/lib/dal/lead";
import { isClosed, type ActivityType, type LeadSource } from "@/lib/leads";
import { StatusBadge } from "../status-badge";
import { ActivityTabs } from "./activity-tabs";
import { AddNoteButton } from "./add-note-button";
import { describeActivity } from "./activity-text";
import { DetailsPanel } from "./details-panel";
import { NoteComposer } from "./note-composer";
import { OverdueBanner } from "./overdue-banner";
import { StatusStepper } from "./status-stepper";

export async function generateMetadata({ params }: PageProps<"/leady/[id]">): Promise<Metadata> {
  const found = await getLead((await params).id);
  return { title: found?.access === "granted" ? found.lead.name : "Lead" };
}

export default function LeadPage({ params }: PageProps<"/leady/[id]">) {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      {/* Lead zależy od sesji (kto pyta) i od id z adresu, więc cała karta renderuje się przy żądaniu. */}
      <Suspense
        fallback={
          <>
            <LeadHeader />
            <LeadCardSkeleton />
          </>
        }
      >
        <LeadCard params={params} />
      </Suspense>
    </main>
  );
}

async function LeadCard({ params }: Pick<PageProps<"/leady/[id]">, "params">) {
  const { id } = await params;
  const found = await getLead(id);
  if (!found) notFound();
  if (found.access === "denied") return <NoAccess />;

  const { lead } = found;
  const [activity, assignable] = await Promise.all([getLeadActivity(id), getAssignableUsers()]);
  const now = new Date();
  const overdue = lead.nextContactAt && !isClosed(lead.status) && daysFrom(now, lead.nextContactAt) < 0;

  const details = <DetailsPanel lead={lead} assignable={assignable} now={now} />;

  return (
    <>
      <LeadHeader lead={lead} details={details} />
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 overflow-auto">
          <div className="mx-auto flex max-w-194 flex-col gap-5 px-8 py-8 max-md:gap-4 max-md:px-4 max-md:pt-1 max-md:pb-6">
            <div className="flex items-center gap-4">
              <Avatar name={lead.name} size="xl" className="max-md:hidden" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <h1 className="truncate text-h1">{lead.name}</h1>
                <p className="text-body text-fg-muted max-md:hidden">{subtitle(lead)}</p>
                {/* Na telefonie zamiast źródła jest numer, bo z tego ekranu się dzwoni (Figma: M03). */}
                <p className="text-body text-fg-muted md:hidden">
                  {[lead.interest, lead.city, lead.phone].filter(Boolean).join(" · ")}
                </p>
                <span className="pt-1.5 md:hidden">
                  <StatusBadge status={lead.status} />
                </span>
              </div>
            </div>

            <div className="max-md:hidden">
              <StatusStepper leadId={lead.id} status={lead.status} />
            </div>

            <div className="grid auto-cols-fr grid-flow-col gap-2 md:hidden">
              <a href={`tel:${lead.phone.replace(/\s/g, "")}`} className={buttonClassName({ className: "h-9" })}>
                <Phone aria-hidden />
                Zadzwoń
              </a>
              {lead.email && (
                <a href={`mailto:${lead.email}`} className={buttonClassName({ variant: "secondary", className: "h-9" })}>
                  <Mail aria-hidden />
                  E-mail
                </a>
              )}
            </div>

            {overdue && <OverdueBanner leadId={lead.id} at={lead.nextContactAt!} note={lead.nextContactNote} now={now} />}

            <ActivityTabs
              notesCount={activity.filter((item) => item.type === "note").length}
              all={
                <div className="flex flex-col gap-5">
                  <NoteComposer leadId={lead.id} now={now} />
                  <ActivityFeed items={activity} now={now} />
                </div>
              }
              notes={
                <div className="flex flex-col gap-5">
                  <NoteComposer leadId={lead.id} now={now} />
                  <ActivityFeed items={activity.filter((item) => item.type === "note")} now={now} empty="Brak notatek." />
                </div>
              }
              changes={<ActivityFeed items={activity.filter((item) => item.type !== "note")} now={now} />}
            />
          </div>
        </div>

        <div className="w-100 shrink-0 overflow-auto border-l border-border px-5 py-6 max-lg:hidden">{details}</div>
      </div>

      {/* Dolny pasek akcji na telefonie (Figma: M03). Kroki statusu nie mieszczą się w jednym rzędzie,
          więc otwierają się w panelu od dołu. */}
      <div className="flex shrink-0 gap-2 border-t border-border bg-surface px-4 pt-3 pb-4 md:hidden">
        <Sheet
          title="Zmień status"
          trigger={
            <button type="button" className={buttonClassName({ variant: "secondary", className: "h-10 flex-1" })}>
              <SquareKanban aria-hidden />
              Zmień status
            </button>
          }
        >
          <StatusStepper leadId={lead.id} status={lead.status} />
        </Sheet>
        <AddNoteButton className="h-10 flex-1" />
      </div>
    </>
  );
}

/**
 * Pasek u góry: okruszki i szybkie akcje. Bez leada (w trakcie ładowania) same okruszki.
 * Na telefonie strzałka powrotu, a pod „…” szczegóły, które na komputerze stoją w prawej kolumnie.
 */
function LeadHeader({ lead, details }: { lead?: LeadDetails; details?: React.ReactNode }) {
  return (
    <>
      <header className="grid h-13 shrink-0 grid-cols-[2.75rem_1fr_2.75rem] items-center px-1 md:hidden">
        <Link
          href="/leady"
          aria-label="Wróć do listy leadów"
          className="grid size-11 place-items-center rounded-md text-fg outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
        >
          <ArrowLeft aria-hidden className="size-5" />
        </Link>
        <span aria-hidden className="text-center text-small text-fg-muted">
          Leady
        </span>
        {lead && details && (
          // Tytułem panelu jest nazwisko, bo sam panel ma już nagłówek „Szczegóły”.
          <Sheet
            title={lead.name}
            trigger={
              <button
                type="button"
                aria-label="Szczegóły leada"
                className="grid size-11 cursor-pointer place-items-center rounded-md text-fg-secondary outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
              >
                <MoreHorizontal aria-hidden className="size-5" />
              </button>
            }
          >
            {details}
          </Sheet>
        )}
      </header>
      <DesktopLeadHeader lead={lead} />
    </>
  );
}

function DesktopLeadHeader({ lead }: { lead?: LeadDetails }) {
  return (
    <header className="flex h-13 shrink-0 items-center gap-2 border-b border-border px-5 max-md:hidden">
      <nav aria-label="Okruszki" className="flex min-w-0 items-center gap-2 text-body">
        <Link href="/leady" className="flex items-center gap-2 text-fg-muted hover:text-fg">
          <List aria-hidden className="size-5" />
          Leady
        </Link>
        {lead && (
          <>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-muted" />
            <span aria-current="page" className="truncate text-fg">
              {lead.name}
            </span>
          </>
        )}
      </nav>
      {lead && (
        <div className="ml-auto flex items-center gap-2">
          {lead.email && (
            <a href={`mailto:${lead.email}`} className={buttonClassName({ variant: "ghost" })}>
              <Mail aria-hidden />
              E-mail
            </a>
          )}
          <a href={`tel:${lead.phone.replace(/\s/g, "")}`} className={buttonClassName({ variant: "secondary" })}>
            <Phone aria-hidden />
            Zadzwoń
          </a>
        </div>
      )}
    </header>
  );
}

const SOURCE_PHRASE: Record<LeadSource, string> = {
  form: "z formularza",
  phone: "z telefonu",
  import: "z importu",
  referral: "z polecenia",
};

// „Pompa ciepła · Oleśnica · z formularza 28.11.2026”, z pominięciem pustych pól.
function subtitle(lead: LeadDetails) {
  return [lead.interest, lead.city, `${SOURCE_PHRASE[lead.source]} ${formatDate(lead.createdAt)}`]
    .filter(Boolean)
    .join(" · ");
}

const EVENT_ICON: Record<Exclude<ActivityType, "note">, typeof FileText> = {
  created: FileText,
  status_changed: SquareKanban,
  owner_changed: UserPlus,
  next_contact_set: Calendar,
};

function ActivityFeed({ items, now, empty = "Brak wpisów." }: { items: LeadActivityItem[]; now: Date; empty?: string }) {
  if (items.length === 0) return <p className="text-body text-fg-muted">{empty}</p>;

  return (
    <ol className="flex flex-col gap-3">
      {items.map((item) =>
        item.type === "note" ? (
          <li key={item.id} className="flex gap-3">
            <Avatar name={item.actor?.name} />
            <article className="flex min-w-0 flex-1 flex-col gap-1 rounded-lg bg-hover px-3 py-2.5">
              <p className="text-small text-fg-muted">
                {item.actor?.name ?? "Usunięte konto"} · notatka ·{" "}
                <time dateTime={item.createdAt.toISOString()}>{formatRelativeDateTime(item.createdAt, now)}</time>
              </p>
              <p className="text-body whitespace-pre-line text-fg">{item.body}</p>
            </article>
          </li>
        ) : (
          <li key={item.id} className="flex items-center gap-3 py-1">
            <EventIcon type={item.type} />
            <p className="text-body text-fg-secondary">
              {describeActivity(item, now)}
              <span className="text-fg-muted">
                {" · "}
                <time dateTime={item.createdAt.toISOString()}>{formatRelativeDateTime(item.createdAt, now)}</time>
              </span>
            </p>
          </li>
        ),
      )}
    </ol>
  );
}

function EventIcon({ type }: { type: Exclude<ActivityType, "note"> }) {
  const Icon = EVENT_ICON[type];
  return (
    <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-sm bg-subtle text-fg-secondary">
      <Icon className="size-3.5" />
    </span>
  );
}

/** Stan z Figmy „S02”: handlowiec otworzył link do leada, który należy do kogoś innego. */
// Układ karty: nagłówek z awatarem, kroki statusu i notatka po lewej, szczegóły po prawej.
function LeadCardSkeleton() {
  return (
    <div aria-busy className="flex min-h-0 flex-1">
      <LoadingLabel>Wczytuję lead…</LoadingLabel>
      <div className="mx-auto flex w-full max-w-194 flex-1 flex-col gap-5 px-8 py-8 max-md:px-4 max-md:pt-1">
        <div className="flex items-center gap-4">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-52" />
            <Skeleton className="h-3.5 w-72" />
          </div>
        </div>
        <Skeleton className="h-8 w-80 rounded-md" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
      <div className="flex w-100 shrink-0 flex-col gap-4 border-l border-border px-5 py-6 max-lg:hidden">
        <Skeleton className="h-4 w-24" />
        {Array.from({ length: 8 }, (_, row) => (
          <Skeleton key={row} className="h-3.5 w-full" />
        ))}
      </div>
    </div>
  );
}

function NoAccess() {
  return (
    <>
      <LeadHeader />
      <StateMessage
        as="h1"
        icon={Lock}
        title="Nie masz dostępu do tego leada"
        className="flex-1"
        action={
          <Link href="/leady" className={buttonClassName({ variant: "secondary" })}>
            <ArrowLeft aria-hidden />
            Wróć do moich leadów
          </Link>
        }
      >
        Ten lead jest przypisany do innej osoby. Poproś szefa zespołu o przepisanie albo wróć do swoich leadów.
      </StateMessage>
    </>
  );
}
