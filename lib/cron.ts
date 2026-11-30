import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Czy żądanie do endpointu cron przyszło od naszego harmonogramu (Vercel Cron albo GitHub Actions).
 * Oba wysyłają nagłówek `Authorization: Bearer <CRON_SECRET>`, tak jak zaleca dokumentacja Vercela.
 *
 * Porównujemy skróty SHA-256 przez timingSafeEqual: zwykłe `===` kończy się na pierwszym różnym znaku,
 * więc po czasie odpowiedzi dałoby się zgadywać sekret znak po znaku.
 */
export function isCronRequestAuthorized(authorization: string | null, secret: string | undefined): boolean {
  // Krótki albo brakujący sekret to błąd konfiguracji. Wtedy endpoint jest zamknięty dla wszystkich.
  if (!secret || secret.length < 16 || !authorization) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
