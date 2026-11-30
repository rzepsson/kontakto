import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { auth } from "../auth";
import { db } from "../db";
import { account, passwordReset, session, user } from "../db/schema";
import { hashLinkToken, isLinkToken } from "./link-token";

// Zmiana hasła z linku, który szef utworzył na ekranie Zespół. Bez sesji, bo właśnie po to jest
// ten link: ktoś nie pamięta hasła i nie może się zalogować. Uprawnieniem jest sam token.

/** Błąd, którego treść można pokazać osobie z linku. */
export class PasswordResetError extends Error {}

export type PasswordResetLookup =
  | { status: "valid"; name: string; email: string }
  | { status: "expired" }
  | { status: "used" }
  | { status: "not_found" };

export async function getPasswordResetByToken(token: string): Promise<PasswordResetLookup> {
  if (!isLinkToken(token)) return { status: "not_found" };

  const [found] = await db
    .select({
      expiresAt: passwordReset.expiresAt,
      usedAt: passwordReset.usedAt,
      name: user.name,
      email: user.email,
      active: user.active,
    })
    .from(passwordReset)
    .innerJoin(user, eq(user.id, passwordReset.userId))
    .where(eq(passwordReset.tokenHash, hashLinkToken(token)));

  // Konto dezaktywowane już po utworzeniu linku traktujemy jak brak linku: hasło i tak by nic nie dało.
  if (!found || !found.active) return { status: "not_found" };
  if (found.usedAt) return { status: "used" };
  if (found.expiresAt <= new Date()) return { status: "expired" };
  return { status: "valid", name: found.name, email: found.email };
}

/**
 * Ustawia nowe hasło i wylogowuje wszystkie dotychczasowe sesje tego konta: skoro hasło trzeba było
 * zmienić, stare sesje mogły trafić w niepowołane ręce. Zwraca e-mail, żeby akcja mogła od razu zalogować.
 */
export async function resetPassword(token: string, password: string): Promise<{ email: string }> {
  if (!isLinkToken(token)) throw new PasswordResetError("Ten link jest nieprawidłowy.");

  // Hashowanie przed transakcją: to celowo wolna operacja, a blokada wiersza ma trwać krótko.
  const ctx = await auth.$context;
  const passwordHash = await ctx.password.hash(password);

  return db.transaction(async (tx) => {
    // Blokada: ten sam link otwarty w dwóch kartach zmieniłby hasło dwa razy.
    const [found] = await tx
      .select({ id: passwordReset.id, userId: passwordReset.userId, expiresAt: passwordReset.expiresAt })
      .from(passwordReset)
      .where(and(eq(passwordReset.tokenHash, hashLinkToken(token)), isNull(passwordReset.usedAt)))
      .for("update");

    if (!found) throw new PasswordResetError("Ten link został już wykorzystany albo zastąpiony nowym.");
    if (found.expiresAt <= new Date()) throw new PasswordResetError("Link wygasł. Poproś szefa zespołu o nowy.");

    const [owner] = await tx.select({ email: user.email, active: user.active }).from(user).where(eq(user.id, found.userId));
    if (!owner?.active) throw new PasswordResetError("To konto jest nieaktywne. Skontaktuj się z szefem zespołu.");

    // Konto z zaproszenia albo seeda ma zawsze login e-mailem i hasłem (`credential`), ale gdyby go nie było,
    // zakładamy je, żeby link naprawdę umożliwił logowanie.
    const updated = await tx
      .update(account)
      .set({ password: passwordHash })
      .where(and(eq(account.userId, found.userId), eq(account.providerId, "credential")))
      .returning({ id: account.id });
    if (updated.length === 0) {
      const accountId = ctx.generateId({ model: "account" }) || crypto.randomUUID();
      await tx.insert(account).values({
        id: accountId,
        accountId: found.userId,
        providerId: "credential",
        userId: found.userId,
        password: passwordHash,
      });
    }

    await tx.update(passwordReset).set({ usedAt: new Date() }).where(eq(passwordReset.id, found.id));
    await tx.delete(session).where(eq(session.userId, found.userId));
    return { email: owner.email };
  });
}
