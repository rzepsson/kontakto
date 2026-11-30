// Daty w Kontakto liczymy w polskiej strefie czasowej, niezależnie od tego, gdzie stoi serwer.
// „Dziś” i „zaległy” muszą znaczyć to samo dla handlowca w Opolu i dla serwera we Frankfurcie.

export const TIME_ZONE = "Europe/Warsaw";

const DAY_MS = 24 * 60 * 60 * 1000;

const ymdFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const offsetFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  timeZoneName: "longOffset",
});

/** Numer dnia kalendarzowego (w Polsce) liczony od 1970-01-01. Różnica dwóch takich numerów to liczba dni. */
export function dayNumber(date: Date): number {
  const [year, month, day] = ymdFormat.format(date).split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

/** Ile dni kalendarzowych dzieli `date` od `now` (0 = ten sam dzień, -1 = wczoraj, 1 = jutro). */
export function daysFrom(now: Date, date: Date): number {
  return dayNumber(date) - dayNumber(now);
}

/** Moment o podanej godzinie polskiego czasu, `days` dni po dniu `now`, np. jutro o 9:00. */
export function atLocalTime(now: Date, days: number, time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  return fromLocalParts(dayNumber(now) + days, hours, minutes);
}

/**
 * Wartość z <input type="datetime-local"> („2026-12-01T10:30”) jako moment w czasie.
 * Pole nie zna strefy, więc traktujemy wpisaną godzinę jako polską. Zwraca null dla złego formatu.
 */
export function parseLocalDateTime(value: string): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;
  const [year, month, day, hours, minutes] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hours > 23 || minutes > 59) return null;
  return fromLocalParts(Date.UTC(year, month - 1, day) / DAY_MS, hours, minutes);
}

/** Odwrotność parseLocalDateTime: moment w czasie jako wartość dla <input type="datetime-local">. */
export function toLocalInputValue(date: Date): string {
  const parts = Object.fromEntries(localInputFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

const timeFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });
const dayMonthFormat = new Intl.DateTimeFormat("pl-PL", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit" });
const fullDateFormat = new Intl.DateTimeFormat("pl-PL", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Krótko, względem dziś: „dziś, 10:30”, „wczoraj, 15:42”, „jutro, 9:00”, „27.11, 11:20”, „27.11.2025, 11:20”. */
export function formatRelativeDateTime(date: Date, now: Date): string {
  const time = timeFormat.format(date);
  const days = daysFrom(now, date);
  if (days === 0) return `dziś, ${time}`;
  if (days === -1) return `wczoraj, ${time}`;
  if (days === 1) return `jutro, ${time}`;
  const sameYear = ymdFormat.format(date).slice(0, 4) === ymdFormat.format(now).slice(0, 4);
  return `${sameYear ? dayMonthFormat.format(date) : fullDateFormat.format(date)}, ${time}`;
}

/** Sam dzień: „25.11” (z rokiem, gdy inny niż bieżący), np. „podpisana 25.11”. */
export function formatDayMonth(date: Date, now: Date): string {
  const sameYear = ymdFormat.format(date).slice(0, 4) === ymdFormat.format(now).slice(0, 4);
  return sameYear ? dayMonthFormat.format(date) : fullDateFormat.format(date);
}

/** Dzień i godzina bez słów typu „wczoraj”: „27.11, 11:20” (z rokiem, gdy inny niż bieżący). Do historii. */
export function formatDayTime(date: Date, now: Date): string {
  const sameYear = ymdFormat.format(date).slice(0, 4) === ymdFormat.format(now).slice(0, 4);
  return `${sameYear ? dayMonthFormat.format(date) : fullDateFormat.format(date)}, ${timeFormat.format(date)}`;
}

/** Pełna data, np. „26.11.2026” albo z godziną „26.11.2026, 21:47”. */
export function formatDate(date: Date, { withTime = false } = {}): string {
  const day = fullDateFormat.format(date);
  return withTime ? `${day}, ${timeFormat.format(date)}` : day;
}

const localInputFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function fromLocalParts(day: number, hours: number, minutes: number): Date {
  const asUtc = day * DAY_MS + (hours * 60 + minutes) * 60 * 1000;
  // Przesunięcie strefy bierzemy z tego konkretnego dnia, żeby zmiana czasu (CET/CEST) się zgadzała.
  return new Date(asUtc - offsetMinutes(new Date(asUtc)) * 60 * 1000);
}

function offsetMinutes(date: Date): number {
  const name = offsetFormat.formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!match) return 0;
  const [, sign, hours, minutes] = match;
  return (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
}
