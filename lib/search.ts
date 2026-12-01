// Czysta logika wyszukiwania, wspólna dla listy leadów (/leady?q=) i okna „Szukaj”.
// Bez importów serwerowych, bo okno w przeglądarce też musi wiedzieć, kiedy fraza jest „ta sama”.

/** Dłuższej frazy i tak nikt nie wpisze, a nie chcemy wysyłać do bazy wzorca na kilka kilobajtów. */
export const SEARCH_MAX_LENGTH = 100;

/** Od ilu znaków okno „Szukaj” pyta serwer. Jedna litera pasowałaby do prawie wszystkich leadów. */
export const PALETTE_MIN_QUERY = 2;

/** Ile leadów pokazuje okno „Szukaj”. Resztę widać po „Pokaż wszystkie wyniki” na liście. */
export const PALETTE_RESULT_LIMIT = 8;

/**
 * Fraza w postaci, w jakiej idzie do bazy: bez spacji na brzegach i z pojedynczymi spacjami w środku,
 * bo „Jan  Testowy” wklejone z maila ma znaleźć „Jan Testowy”.
 */
export function normalizeSearchQuery(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX_LENGTH).trim();
}

/**
 * Cyfry do porównania z numerem telefonu albo null, gdy fraza nie wygląda na kawałek numeru.
 * - Spacje, myślniki i nawiasy nie mają znaczenia: „500 000 002” to „500000002”.
 * - Dłuższy numer przycinamy do ostatnich 9 cyfr (jak phoneKey w lib/leads.ts), więc „+48 500 000 002”
 *   znajdzie lead zapisany bez kierunkowego.
 * - Poniżej 3 cyfr nie szukamy, inaczej „Jan 2” pasowałoby do niemal każdego numeru.
 */
export function searchDigits(text: string): string | null {
  const digits = text.replace(/\D/g, "");
  if (digits.length < 3) return null;
  return digits.length > 9 ? digits.slice(-9) : digits;
}
