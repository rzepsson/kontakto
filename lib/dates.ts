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
  const day = dayNumber(now) + days;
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
