import { AlertCircle, Bell, BellOff, Check, CheckCheck, Clock, Plus, Sun, UserPlus, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CountBadge } from "@/components/ui/count-badge";
import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";
import { StateMessage } from "@/components/ui/state-message";
import { cn } from "@/lib/cn";
import { pluralPl } from "@/lib/dashboard";
import {
  getNotifications,
  getUnreadNotificationCount,
  NOTIFICATIONS_LIMIT,
  type NotificationItem,
} from "@/lib/dal/notifications";
import {
  describeNotification,
  formatNotificationTime,
  groupByDay,
  type NotificationTone,
  type NotificationType,
} from "@/lib/notifications";
import { markAllReadAction, openNotificationAction } from "./actions";

export const metadata: Metadata = {
  title: "Powiadomienia",
};

const UNREAD_PARAM = "nieprzeczytane";

export default function NotificationsPage({ searchParams }: PageProps<"/powiadomienia">) {
  return (
    <main className="flex min-h-0 flex-1 flex-col max-md:bg-hover">
      {/* Na telefonie (Figma: M05) licznik nad dużym tytułem, a „Oznacz wszystkie” jako sama ikona. */}
      <header className="flex shrink-0 items-end justify-between gap-2 px-4 pt-6 md:hidden">
        <div className="flex flex-col gap-0.5">
          <Suspense fallback={<span className="h-4" />}>
            <UnreadCaption />
          </Suspense>
          <h1 className="text-h1">Powiadomienia</h1>
        </div>
        <form action={markAllReadAction}>
          <button
            type="submit"
            aria-label="Oznacz wszystkie jako przeczytane"
            className="grid size-10 cursor-pointer place-items-center rounded-md text-fg-secondary outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25"
          >
            <CheckCheck aria-hidden className="size-5" />
          </button>
        </form>
      </header>
      <header className="flex h-13 shrink-0 items-center gap-2.5 border-b border-border px-5 max-md:hidden">
        <Bell aria-hidden className="size-5 text-fg-secondary" />
        <h1 className="text-h2">Powiadomienia</h1>
        <form action={markAllReadAction} className="ml-auto">
          <button
            type="submit"
            className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-label text-fg-secondary outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25"
          >
            <Check aria-hidden className="size-3.5" />
            Oznacz wszystkie jako przeczytane
          </button>
        </form>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto flex w-full max-w-180 flex-col gap-3 px-5 pt-6 pb-10 max-md:px-4 max-md:pt-4">
          {/* Lista zależy od sesji i adresu, więc renderuje się przy każdym żądaniu. */}
          <Suspense fallback={<NotificationsSkeleton />}>
            <NotificationsContent searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function UnreadCaption() {
  const unread = await getUnreadNotificationCount();
  return (
    <p className="text-caption text-fg-muted">
      {unread > 0 ? `${unread} ${pluralPl(unread, "nieprzeczytane", "nieprzeczytane", "nieprzeczytanych")}` : "Wszystko przeczytane"}
    </p>
  );
}

async function NotificationsContent({ searchParams }: Pick<PageProps<"/powiadomienia">, "searchParams">) {
  const unreadOnly = (await searchParams).widok === UNREAD_PARAM;  const { items, unread } = await getNotifications({ unreadOnly });
  const now = new Date();

  return (
    <>
      <nav aria-label="Filtr" className="flex gap-2">
        <Tab href="/powiadomienia" active={!unreadOnly}>
          Wszystkie
        </Tab>
        <Tab href={`/powiadomienia?widok=${UNREAD_PARAM}`} active={unreadOnly}>
          Nieprzeczytane
          <CountBadge count={unread} tone={unreadOnly ? "brand" : "neutral"} />
        </Tab>
      </nav>

      {items.length === 0 ? (
        <Empty unreadOnly={unreadOnly} />
      ) : (
        groupByDay(items, now).map((group) => (
          <section key={group.label} aria-label={group.label} className="flex flex-col gap-2 pt-1">
            <h2 className="text-caption text-fg-muted">{group.label}</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
              {group.items.map((item) => (
                <li key={item.id}>
                  <Notification item={item} now={now} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {items.length === NOTIFICATIONS_LIMIT && (
        <p className="text-caption text-fg-muted">Pokazujemy {NOTIFICATIONS_LIMIT} najnowszych powiadomień.</p>
      )}
    </>
  );
}

function NotificationsSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-3">
      <LoadingLabel>Wczytuję powiadomienia…</LoadingLabel>
      <div className="flex gap-2">
        <Skeleton className="h-7.5 w-24 rounded-md" />
        <Skeleton className="h-7.5 w-36 rounded-md" />
      </div>
      <Skeleton className="mt-1 h-3 w-10" />
      <div className="divide-y divide-border rounded-lg border border-border">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-start gap-3 px-4 py-3">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2 pt-0.5">
              <Skeleton className="h-3.5 w-64" />
              <Skeleton className="h-3 w-48" />
              <Skeleton className="h-2.5 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-7.5 items-center gap-1.5 rounded-md border px-2.5 text-body transition-colors",
        "outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
        active ? "border-brand bg-brand-subtle text-fg-brand" : "border-border bg-surface text-fg-secondary hover:bg-hover",
      )}
    >
      {children}
    </Link>
  );
}

const ICON: Record<NotificationType, LucideIcon> = {
  new_form_lead: Plus,
  assigned: UserPlus,
  contact_due: Clock,
  contact_overdue: AlertCircle,
  daily_digest: Sun,
};

const TONE: Record<NotificationTone, string> = {
  accent: "bg-accent-subtle text-fg-accent",
  brand: "bg-brand-subtle text-fg-brand",
  danger: "bg-danger-subtle text-fg-danger",
};

function Notification({ item, now }: { item: NotificationItem; now: Date }) {
  const { title, detail, tone } = describeNotification(item, now);
  const Icon = ICON[item.type];
  const unread = !item.readAt;

  // Formularz, a nie link: otwarcie zmienia stan (przeczytane), a prefetch linku zrobiłby to bez kliknięcia.
  return (
    <form action={openNotificationAction.bind(null, item.id)}>
      <button
        type="submit"
        className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left outline-none hover:bg-hover focus-visible:bg-hover focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:ring-inset"
      >
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", TONE[tone])}>
          <Icon aria-hidden className="size-4.5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={cn("text-body", unread ? "font-medium text-fg" : "text-fg-secondary")}>{title}</span>
          {detail && <span className="text-small text-fg-secondary">{detail}</span>}
          <time dateTime={item.createdAt.toISOString()} className="text-caption text-fg-muted">
            {formatNotificationTime(item.createdAt, now)}
          </time>
        </span>
        {unread && (
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand">
            <span className="sr-only">Nieprzeczytane</span>
          </span>
        )}
      </button>
    </form>
  );
}

function Empty({ unreadOnly }: { unreadOnly: boolean }) {
  return (
    <StateMessage icon={BellOff} title={unreadOnly ? "Wszystko przeczytane" : "Brak powiadomień"} className="py-16">
      {unreadOnly
        ? "Nowe leady, przypisania i terminy kontaktów pojawią się tutaj."
        : "Tutaj trafią nowe leady, przypisania, terminy kontaktów i podsumowanie dnia."}
    </StateMessage>
  );
}
