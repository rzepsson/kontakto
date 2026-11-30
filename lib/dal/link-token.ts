import "server-only";

import { createHash, randomBytes } from "node:crypto";

// Tokeny do linków, które szef przekazuje dalej: zaproszenia i zmiany hasła. Token ma 256 bitów, więc
// nie da się go zgadnąć, a w bazie zapisujemy tylko jego skrót. Wyciek bazy nie daje więc działających linków.

/** Nowy token do linku i jego skrót do zapisania w bazie. */
export function newLinkToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashLinkToken(token) };
}

export function hashLinkToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** 32 bajty w base64url to zawsze 43 znaki. Inne wartości odrzucamy, zanim zapytamy bazę. */
export function isLinkToken(token: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}
