import { atLocalTime, toLocalInputValue } from "@/lib/dates";

// Szybkie terminy pod polem „Następny kontakt” na telefonie (Figma: M04). Wpisywanie daty kciukiem
// w systemowym kalendarzu to kilka kroków, a zwykle chodzi o jedno z tych czterech.

export const QUICK_DATES = [
  { key: "today", label: "Dziś", days: 0 },
  { key: "tomorrow", label: "Jutro", days: 1 },
  { key: "in3days", label: "Za 3 dni", days: 3 },
  { key: "in7days", label: "Za tydzień", days: 7 },
] as const;

/** Godzina, o której zwykle zaczyna się oddzwanianie. Ta sama, którą podpowiada okienko z datą na karcie leada. */
const DEFAULT_TIME = "9:00";

/**
 * Wartość dla pola datetime-local. Na kolejne dni zawsze 9:00, a na dziś najbliższa pełna godzina,
 * bo 9:00 mogło już minąć i lead od razu byłby zaległy.
 */
export function quickDateValue(days: number, now: Date): string {
  if (days > 0) return toLocalInputValue(atLocalTime(now, days, DEFAULT_TIME));
  // Polska jest przesunięta względem UTC o pełne godziny, więc pełna godzina w UTC to też pełna godzina u nas.
  const nextHour = new Date(now);
  nextHour.setUTCMinutes(0, 0, 0);
  nextHour.setUTCHours(nextHour.getUTCHours() + 1);
  return toLocalInputValue(nextHour);
}
