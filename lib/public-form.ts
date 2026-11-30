import { createHmac, timingSafeEqual } from "node:crypto";

// Ochrona publicznego formularza (/wycena) przed spamem. Formularz działa bez logowania, więc zamiast
// uprawnień są trzy bariery: ukryte pole-pułapka (honeypot), podpisany czas otwarcia formularza i limit
// zgłoszeń na adres IP. Tutaj jest czysta logika, a zapis i liczenie zgłoszeń w lib/dal/public-lead.ts.
// Sekret dostaje każda funkcja w parametrze, żeby dało się ją przetestować bez zmiennych środowiska.

export const FORM_GUARD = {
  /** Szybciej niż w 3 sekundy formularz wypełnia tylko bot (albo autouzupełnianie i bardzo szybki palec). */
  minFillMs: 3_000,
  /** Starszy podpis odrzucamy, żeby jeden pobrany formularz nie służył botowi w nieskończoność. */
  maxAgeMs: 24 * 60 * 60 * 1000,
  /** Zgłoszenia z jednego adresu IP na godzinę. Rodzina za jednym routerem zmieści się z zapasem. */
  perIpPerHour: 5,
  /** Bezpiecznik na atak z wielu adresów naraz: powyżej tego formularz chwilowo nie przyjmuje zgłoszeń. */
  globalPerHour: 200,
} as const;

/** Nazwa ukrytego pola-pułapki. Brzmi jak prawdziwe pole, bo boty chętnie wypełniają takie nazwy. */
export const HONEYPOT_FIELD = "website";

export type FormStartCheck = "ok" | "too_fast" | "expired" | "invalid";

function sign(value: string, secret: string) {
  // Przedrostek oddziela te podpisy od innych zastosowań tego samego sekretu.
  return createHmac("sha256", secret).update(`kontakto-form-start:${value}`).digest("base64url");
}

/** Podpisany czas otwarcia formularza, do ukrytego pola. Klient go nie podrobi, bo nie zna sekretu. */
export function signFormStart(now: Date, secret: string): string {
  const issuedAt = String(now.getTime());
  return `${issuedAt}.${sign(issuedAt, secret)}`;
}

/** Czy formularz otwarto naprawdę i w rozsądnym czasie przed wysłaniem. */
export function checkFormStart(token: string, now: Date, secret: string): FormStartCheck {
  const match = /^(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return "invalid";

  const [, issuedAt, signature] = match;
  const expected = Buffer.from(sign(issuedAt, secret));
  // Porównanie w stałym czasie, żeby po czasie odpowiedzi nie dało się zgadywać podpisu znak po znaku.
  if (!timingSafeEqual(Buffer.from(signature), expected)) return "invalid";

  const elapsed = now.getTime() - Number(issuedAt);
  // Czas z przyszłości to podpis z innego zegara albo spreparowany; i tak nie przepuszczamy.
  if (elapsed < FORM_GUARD.minFillMs) return "too_fast";
  if (elapsed > FORM_GUARD.maxAgeMs) return "expired";
  return "ok";
}

/**
 * Adres IP klienta z nagłówków. Ufamy pierwszemu wpisowi z `x-forwarded-for`, bo na Vercelu ten nagłówek
 * ustawia platforma i klient go nie podmieni. Przy własnym serwerze bez proxy ktoś mógłby go podrobić
 * i ominąć limit na adres; wtedy zostaje limit globalny.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headers.get("x-real-ip")?.trim();
  // Bez adresu wszystkie takie zgłoszenia trafiają do jednego worka, czyli limit działa ostrzej, a nie wcale.
  return ip ? ip.slice(0, 64) : "unknown";
}

/** Skrót adresu IP do bazy. HMAC, a nie zwykły SHA-256, bo adresów IPv4 jest na tyle mało, że dałoby się je odgadnąć. */
export function hashIp(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(`kontakto-form-ip:${ip}`).digest("hex");
}
