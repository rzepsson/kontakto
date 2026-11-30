import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { auth } from "../auth";
import { db } from "../db";
import { account, teamInvite, user } from "../db/schema";
import { hashLinkToken, isLinkToken } from "./link-token";

// Przyjęcie zaproszenia do zespołu. Bez sesji: osoba z linku nie ma jeszcze konta, więc uprawnieniem
// jest sam token (lib/dal/link-token.ts). Tak samo działa tylko zmiana hasła z linku (password-reset.ts).

/** Błąd, którego treść można pokazać zapraszanej osobie. */
export class InviteError extends Error {}

export type InviteLookup =
  | { status: "valid"; name: string; email: string }
  | { status: "expired" }
  | { status: "used" }
  | { status: "not_found" };

export async function getInviteByToken(token: string): Promise<InviteLookup> {
  if (!isLinkToken(token)) return { status: "not_found" };

  const [invite] = await db
    .select({ name: teamInvite.name, email: teamInvite.email, expiresAt: teamInvite.expiresAt, acceptedAt: teamInvite.acceptedAt })
    .from(teamInvite)
    .where(eq(teamInvite.tokenHash, hashLinkToken(token)));

  if (!invite) return { status: "not_found" };
  if (invite.acceptedAt) return { status: "used" };
  if (invite.expiresAt <= new Date()) return { status: "expired" };
  return { status: "valid", name: invite.name, email: invite.email };
}

/**
 * Zakłada konto z zaproszenia i oznacza je jako wykorzystane. Zwraca e-mail, żeby akcja mogła od razu
 * zalogować nową osobę. Konto i hasło zapisujemy sami, w jednej transakcji z zaproszeniem, w tym samym
 * kształcie co Better Auth (logowanie e-mailem i hasłem to dla niego konto `credential`).
 */
export async function acceptInvite(token: string, input: { name: string; password: string }): Promise<{ email: string }> {
  if (!isLinkToken(token)) throw new InviteError("Ten link do zaproszenia jest nieprawidłowy.");

  const ctx = await auth.$context;
  // Hasło hashujemy przed transakcją: to celowo wolna operacja, a blokada zaproszenia ma trwać krótko.
  const passwordHash = await ctx.password.hash(input.password);
  const userId = ctx.generateId({ model: "user" }) || randomUUID();
  const accountId = ctx.generateId({ model: "account" }) || randomUUID();

  return db.transaction(async (tx) => {
    // Blokada wiersza: dwa kliknięcia w ten sam link naraz założyłyby dwa konta.
    const [invite] = await tx
      .select()
      .from(teamInvite)
      .where(and(eq(teamInvite.tokenHash, hashLinkToken(token)), isNull(teamInvite.acceptedAt)))
      .for("update");

    if (!invite) throw new InviteError("To zaproszenie zostało już wykorzystane albo anulowane.");
    if (invite.expiresAt <= new Date()) throw new InviteError("Link do zaproszenia wygasł. Poproś szefa zespołu o nowy.");

    const [taken] = await tx
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.email}) = ${invite.email}`);
    if (taken) throw new InviteError("Konto z tym adresem e-mail już istnieje. Zaloguj się albo poproś szefa o pomoc.");

    await tx.insert(user).values({
      id: userId,
      name: input.name,
      email: invite.email,
      // Adres potwierdza sam link: dotarł do tej osoby, a token zna tylko ona.
      emailVerified: true,
      role: invite.role,
    });
    await tx.insert(account).values({
      id: accountId,
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
    await tx.update(teamInvite).set({ acceptedAt: new Date() }).where(eq(teamInvite.id, invite.id));

    return { email: invite.email };
  });
}
