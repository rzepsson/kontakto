import { atLocalTime, dayNumber } from "./dates";
import { LEAD_SOURCES, type LeadSource } from "./leads";

// Okresy i wyliczenia do dashboardu. Bez importów serwerowych: liczby przychodzą z lib/dal/dashboard.ts,
// a tutaj zamieniamy je na teksty, procenty i szerokości słupków.

export const DASHBOARD_PERIODS = ["7d", "30d", "quarter"] as const;
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

export const DEFAULT_PERIOD: DashboardPeriod = "7d";

export const PERIOD_INFO: Record<
  DashboardPeriod,
  { param: string; chip: string; label: string; previous: string }
> = {
  "7d": { param: "7-dni", chip: "7 dni", label: "7 dni", previous: "poprzedni tydzień" },
  "30d": { param: "30-dni", chip: "30 dni", label: "30 dni", previous: "poprzednie 30 dni" },
  quarter: { param: "kwartal", chip: "Ten kwartał", label: "ten kwartał", previous: "poprzedni kwartał" },
};

/** Bieżący okres [from, to) i poprzedni [previousFrom, previousTo), z którym go porównujemy. */
export type PeriodRange = { from: Date; to: Date; previousFrom: Date; previousTo: Date };

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Granice okresu w polskim czasie. „7 dni” to dziś i 6 poprzednich dni od północy, „Ten kwartał”
 * liczy się od 1 stycznia, kwietnia, lipca albo października.
 * Poprzedni okres kończy się w tym samym „miejscu”: w czwartek o 10:00 porównujemy z poprzednimi
 * 7 dniami do czwartku 10:00, a nie z pełnym tygodniem, bo bieżący jeszcze trwa.
 */
export function periodRange(period: DashboardPeriod, now: Date): PeriodRange {
  let from: Date;
  let previousFrom: Date;
  if (period === "quarter") {
    from = quarterStart(now, 0);
    previousFrom = quarterStart(now, -1);
  } else {
    const days = period === "7d" ? 7 : 30;
    from = atLocalTime(now, -(days - 1), "0:00");
    previousFrom = atLocalTime(now, -(2 * days - 1), "0:00");
  }

  // Kwartały mają różną długość, więc koniec poprzedniego okresu nie może wejść w bieżący.
  const previousTo = new Date(Math.min(previousFrom.getTime() + (now.getTime() - from.getTime()), from.getTime()));
  return { from, to: now, previousFrom, previousTo };
}

/** Północ pierwszego dnia kwartału (polski czas); `offset` -1 to poprzedni kwartał. */
function quarterStart(now: Date, offset: number) {
  const today = dayNumber(now);
  // Numer dnia z dayNumber to dzień w Polsce zapisany jako data UTC, więc rok i miesiąc czytamy w UTC.
  const date = new Date(today * DAY_MS);
  const month = Math.floor(date.getUTCMonth() / 3) * 3 + offset * 3;
  const firstDay = Date.UTC(date.getUTCFullYear(), month, 1) / DAY_MS;
  return atLocalTime(now, firstDay - today, "0:00");
}

const signedFormat = new Intl.NumberFormat("pl-PL", { signDisplay: "exceptZero" });
const percentFormat = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 });
const decimalPercentFormat = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signedDecimalFormat = new Intl.NumberFormat("pl-PL", {
  signDisplay: "exceptZero",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Kolor podpisu pod liczbą: wzrost, spadek albo bez zmian. */
export type Trend = "up" | "down" | "flat";

function trendOf(delta: number): Trend {
  return delta > 0 ? "up" : delta < 0 ? "down" : "flat";
}

/** Zmiana liczby względem poprzedniego okresu, np. „+5 vs poprzedni tydzień”. */
export function describeCountChange(current: number, previous: number, period: DashboardPeriod) {
  const delta = current - previous;
  return { text: `${signedFormat.format(delta)} vs ${PERIOD_INFO[period].previous}`, trend: trendOf(delta) };
}

/** Udział jako procent całości, np. 0,146 → „14,6%”. `null`, gdy nie ma z czego liczyć. */
export function conversionRate(won: number, created: number): number | null {
  return created > 0 ? won / created : null;
}

export function formatConversion(rate: number | null) {
  return rate === null ? "–" : `${decimalPercentFormat.format(rate * 100)}%`;
}

/**
 * Zmiana konwersji w punktach procentowych, np. „+2,1 pp”. Bez porównania, gdy któryś okres nie miał
 * nowych leadów. Liczymy z zaokrąglonych wartości, żeby różnica zgadzała się z tym, co widać na ekranie.
 */
export function describeConversionChange(current: number | null, previous: number | null) {
  if (current === null || previous === null) return null;
  const delta = round1(current * 100) - round1(previous * 100);
  return { text: `${signedDecimalFormat.format(delta)} pp`, trend: trendOf(round1(delta)) };
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

/** Procent całości bez miejsc po przecinku, np. „65%”. */
export function formatShare(part: number, whole: number) {
  return `${percentFormat.format(whole > 0 ? (part / whole) * 100 : 0)}%`;
}

/**
 * Procentowy udział źródeł w liczbach całkowitych, które sumują się do 100 (metoda największych reszt).
 * Zwykłe zaokrąglanie dałoby czasem 99% albo 101% i ktoś by to zauważył.
 */
export function sourceShares(counts: Record<LeadSource, number>): Record<LeadSource, number> {
  const total = LEAD_SOURCES.reduce((sum, source) => sum + counts[source], 0);
  const shares = Object.fromEntries(LEAD_SOURCES.map((source) => [source, 0])) as Record<LeadSource, number>;
  if (total === 0) return shares;

  const exact = LEAD_SOURCES.map((source) => ({ source, value: (counts[source] / total) * 100 }));
  for (const { source, value } of exact) shares[source] = Math.floor(value);

  let missing = 100 - exact.reduce((sum, { source }) => sum + shares[source], 0);
  // Przy równych resztach pierwszeństwo ma kolejność z LEAD_SOURCES, żeby wynik był zawsze ten sam.
  const byRemainder = [...exact].sort((a, b) => (b.value % 1) - (a.value % 1));
  for (const { source } of byRemainder) {
    if (missing-- <= 0) break;
    shares[source] += 1;
  }
  return shares;
}

/**
 * Długość słupka jako ułamek najdłuższego (0–1). Najdłuższy wypełnia całe dostępne miejsce,
 * a niezerowe wartości dostają minimum, żeby było je widać obok dużych.
 */
export function barRatio(value: number, max: number) {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(value / max, 0.02);
}

/** Polska odmiana po liczbie: 1 oferta, 2 oferty, 5 ofert, 22 oferty. */
export function pluralPl(count: number, one: string, few: string, many: string) {
  if (count === 1) return one;
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  return lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}
