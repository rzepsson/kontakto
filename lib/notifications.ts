import { daysFrom, formatDayMonth, formatRelativeDateTime, TIME_ZONE } from "./dates";

// Powiadomienia w aplikacji: rodzaje, ich treść i adresy. Bez niczego serwerowego, bo korzysta z tego
// także schemat bazy. Kiedy i komu powstają, decyduje lib/dal/notifications.ts.
//
// Treści celowo bez czasowników w czasie przeszłym („przypisała”, „miała zadzwonić”): po polsku mają rodzaj,
// a z imienia i nazwiska nie da się go pewnie odgadnąć (to samo w historii leada, activity-text.ts).

export const NOTIFICATION_TYPES = ["new_form_lead", "assigned", "contact_due", "contact_overdue", "daily_digest"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Godzina porannego podsumowania i powiadomień o zaległych kontaktach (czas polski). */
export const MORNING_TIME = "08:00";

/**
 * Szczegóły powiadomienia, zależnie od rodzaju. Nazwisko klienta i autora zapisujemy z chwili zdarzenia,
 * tak jak w historii leada.
 */
export type NotificationData = FormLeadData | AssignedData | BulkAssignedData | ContactData | DigestData;

/** new_form_lead */
export type FormLeadData = { leadName: string; interest: string | null; city: string | null };
/** assigned: jeden lead */
export type AssignedData = { leadName: string; interest: string | null; actorName: string };
/** assigned: wiele naraz (import albo przejęcie leadów dezaktywowanego konta) */
export type BulkAssignedData = { count: number; actorName: string; fileName?: string; previousOwner?: string };
/** contact_due, contact_overdue; `at` to termin w ISO */
export type ContactData = { leadName: string; at: string; interest: string | null; city: string | null };
/** daily_digest: szef liczy cały zespół i leady do przypisania, handlowiec swoje leady i swoje nowe */
export type DigestData = { scope: "team" | "own"; today: number; overdue: number; fresh: number };

export type NotificationTone = "accent" | "brand" | "danger";

export type NotificationView = {
  title: string;
  detail: string;
  tone: NotificationTone;
  /** Dokąd prowadzi kliknięcie. */
  href: string;
};

type Described = { type: NotificationType; leadId: string | null; data: NotificationData; readAt?: Date | null };

const timeFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });

function join(...parts: (string | null | undefined)[]) {
  return parts.filter(Boolean).join(" · ");
}

/** Tytuł, opis i cel powiadomienia. `now` do opisów typu „wczoraj o 14:00”. */
export function describeNotification({ type, leadId, data, readAt }: Described, now: Date): NotificationView {
  const leadHref = leadId ? `/leady/${leadId}` : "/leady";

  switch (type) {
    case "new_form_lead": {
      const { leadName, interest, city } = data as FormLeadData;
      return {
        title: `Nowy lead z formularza: ${leadName}`,
        // Przypisanie leada oznacza to powiadomienie jako przeczytane (lib/dal/notifications.ts),
        // więc dopisek przy przeczytanym byłby już nieaktualny.
        detail: join(interest, city, readAt ? null : "czeka na przypisanie"),
        tone: "brand",
        href: leadHref,
      };
    }
    case "assigned": {
      if ("count" in data) {
        const { count, actorName, fileName, previousOwner } = data;
        const origin = fileName ? `z importu pliku ${fileName}` : previousOwner ? `przejęte po koncie ${previousOwner}` : null;
        return {
          title: `Nowe leady dla Ciebie: ${count}`,
          detail: join(origin, `od: ${actorName}`),
          tone: "accent",
          href: "/leady",
        };
      }
      const { leadName, interest, actorName } = data as AssignedData;
      return { title: `Nowy lead dla Ciebie: ${leadName}`, detail: join(`Od: ${actorName}`, interest), tone: "accent", href: leadHref };
    }
    case "contact_due": {
      const { leadName, at, interest, city } = data as ContactData;
      return {
        title: `Czas zadzwonić: ${leadName}`,
        detail: join(`Kontakt zaplanowany na ${timeFormat.format(new Date(at))}`, interest, city),
        tone: "accent",
        href: leadHref,
      };
    }
    case "contact_overdue": {
      const { leadName, at, interest } = data as ContactData;
      return {
        title: `Zaległy kontakt: ${leadName}`,
        detail: join(`Termin minął ${formatRelativeDateTime(new Date(at), now).replace(", ", " o ")}`, interest),
        tone: "danger",
        href: leadHref,
      };
    }
    case "daily_digest": {
      const { scope, today, overdue, fresh } = data as DigestData;
      return {
        title: "Podsumowanie dnia",
        detail: join(`Dziś do kontaktu: ${today}`, `zaległe: ${overdue}`, scope === "team" ? `do przypisania: ${fresh}` : `nowe: ${fresh}`),
        tone: "accent",
        href: "/leady?widok=dzis",
      };
    }
  }
}

const weekdayDayMonth = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short" });

/** Czas powiadomienia jak w Figmie: „teraz”, „10 min temu”, „8:00”, „wczoraj, 16:20”, „pt., 28 lis”. */
export function formatNotificationTime(at: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return "teraz";
  if (minutes < 60) return `${minutes} min temu`;

  const days = daysFrom(now, at);
  if (days === 0) return timeFormat.format(at);
  if (days === -1) return `wczoraj, ${timeFormat.format(at)}`;
  if (days > -7) return weekdayDayMonth.format(at);
  return formatDayMonth(at, now);
}

/** Podział listy na „Dziś” i „Wcześniej”. Kolejność wewnątrz grup zostaje taka jak na wejściu. */
export function groupByDay<T extends { createdAt: Date }>(items: T[], now: Date) {
  const today = items.filter((item) => daysFrom(now, item.createdAt) === 0);
  const earlier = items.filter((item) => daysFrom(now, item.createdAt) !== 0);
  return [
    { label: "Dziś", items: today },
    { label: "Wcześniej", items: earlier },
  ].filter((group) => group.items.length > 0);
}
