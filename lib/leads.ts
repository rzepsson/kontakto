import { daysFrom, TIME_ZONE } from "./dates";

// Słowniki i reguły dotyczące leadów, wspólne dla bazy, serwera i interfejsu.
// Ten plik nie może importować niczego serwerowego, bo korzystają z niego też komponenty klienckie.

export const LEAD_STATUSES = ["new", "contact", "offer", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ["form", "phone", "import", "referral"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

/** Podpowiedzi do pola „Zainteresowanie”. W bazie to zwykły tekst, więc można tam mieć też dokładniejszy opis. */
export const INTERESTS = ["Fotowoltaika", "Pompa ciepła", "Magazyn energii", "PV + magazyn"] as const;

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Nowy",
  contact: "Kontakt",
  offer: "Oferta",
  won: "Umowa",
  lost: "Utracony",
};

export const SOURCE_LABEL: Record<LeadSource, string> = {
  form: "Formularz",
  phone: "Telefon",
  import: "Import",
  referral: "Polecenie",
};

export const ACTIVITY_TYPES = ["created", "note", "status_changed", "owner_changed", "next_contact_set"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Szczegóły zdarzenia w historii leada, zależnie od jego typu. Notatka ma tylko treść, bez szczegółów. */
export type ActivityData =
  | { source: LeadSource; consent: boolean; fileName?: string } // created (fileName przy imporcie)
  | { from: LeadStatus; to: LeadStatus } // status_changed
  // owner_changed (null = lead wrócił do puli); deactivatedOwner, gdy leady przeszły po dezaktywacji konta
  | { ownerName: string | null; deactivatedOwner?: string }
  | { at: string | null }; // next_contact_set (ISO albo null = termin usunięty)

/** Leady zamknięte (umowa albo utracony) nie mają już następnego kontaktu i nie trafiają do „Zaległych”. */
export const CLOSED_STATUSES = ["won", "lost"] as const satisfies readonly LeadStatus[];

export function isClosed(status: LeadStatus) {
  return (CLOSED_STATUSES as readonly LeadStatus[]).includes(status);
}

export type NextContactTone = "overdue" | "today" | "planned" | "unset" | "closed";

const timeFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });
const weekdayFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, weekday: "short" });
const dayMonthFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, day: "numeric", month: "short" });

/**
 * Tekst do kolumny „Następny kontakt”, np. „Dziś, 10:30”, „Zaległy: wczoraj”, „śr., 3 gru”.
 * Na kartach pipeline (`compact`) zaległe są krócej: „wczoraj”, „3 dni temu”, bo kolor i ikona
 * już mówią, że to zaległość.
 * `now` jest parametrem, żeby dało się to przetestować bez podmieniania zegara.
 */
export function describeNextContact(
  at: Date | null,
  status: LeadStatus,
  now: Date,
  { compact = false } = {},
): { tone: NextContactTone; label: string } {
  if (isClosed(status)) return { tone: "closed", label: "—" };
  if (!at) return { tone: "unset", label: "Nie ustawiono" };

  const days = daysFrom(now, at);
  if (days === -1) return { tone: "overdue", label: compact ? "wczoraj" : "Zaległy: wczoraj" };
  if (days < -1) return { tone: "overdue", label: compact ? `${-days} dni temu` : `Zaległy: ${-days} dni` };
  if (days === 0) return { tone: "today", label: `Dziś, ${timeFormat.format(at)}` };
  if (days === 1) return { tone: "planned", label: `jutro, ${timeFormat.format(at)}` };
  return { tone: "planned", label: `${weekdayFormat.format(at)}, ${dayMonthFormat.format(at)}` };
}

const plnFormat = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 0 });

/** Kwota oferty w złotych, np. „32 900 zł”. */
export function formatPln(value: number) {
  return plnFormat.format(value);
}

/**
 * Klucz do wykrywania duplikatów: ostatnie 9 cyfr numeru. Dzięki temu „+48 500 000 002”,
 * „500-000-002” i „500000002” to ten sam numer. Krótsze numery porównujemy w całości.
 */
export function phoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length > 9 ? digits.slice(-9) : digits;
}

/** Inicjały do awatara: „Anna Przykładowa” → „AP”. */
export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
