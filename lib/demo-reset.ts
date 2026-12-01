import { randomBytes } from "node:crypto";
import { eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "./db";
import { demoState, formSubmission, lead, leadActivity, leadImport, notification, passwordReset, teamInvite, user } from "./db/schema";
import { DEMO_INVITE, DEMO_USERS, isDemoResetDue } from "./demo";
import { buildDemoActivity, buildDemoLeads, buildDemoNotifications } from "./demo-leads";
import { INVITE_TTL_HOURS } from "./team";

// Przywraca dane demo do stanu początkowego: kasuje wszystkie leady (historia znika razem z nimi)
// i wgrywa fikcyjne od nowa, z terminami liczonymi od „teraz”. Używają go:
// - wejście do demo (resetDemoIfDue): gdy od ostatniego resetu minęło DEMO_RESET_MINUTES, dane wracają
//   do stanu początkowego tuż przed zalogowaniem. Baza pracuje więc tylko wtedy, gdy ktoś naprawdę
//   przychodzi, a harmonogram co pół godziny budziłby ją przez całą dobę (darmowy Neon liczy czas pracy),
// - `pnpm db:seed`,
// - /api/cron/reset-demo, wołany raz na dobę przez Vercel Cron, żeby sprzątnąć też bez odwiedzających
//   (np. leady z publicznego formularza).
//
// Bez `server-only`, bo importuje go też skrypt seed uruchamiany zwykłym Node.

// Dowolna stała liczba, byle ta sama przy każdym resecie: po niej Postgres rozpoznaje „naszą” blokadę.
const RESET_LOCK_ID = 727_001;

export type DemoResetResult =
  | { status: "done"; leads: number; activity: number }
  /** Inny reset właśnie trwa. */
  | { status: "skipped" }
  /** Tryb „tylko gdy trzeba”, a dane są jeszcze świeże. */
  | { status: "fresh" };

/** Reset przy wejściu do demo: tylko jeśli od poprzedniego minęło DEMO_RESET_MINUTES. */
export function resetDemoIfDue(now = new Date()) {
  return resetDemoData(now, { onlyIfDue: true });
}

export async function resetDemoData(now = new Date(), { onlyIfDue = false } = {}): Promise<DemoResetResult> {
  return db.transaction(async (tx) => {
    // Dwa resety naraz wgrałyby dane podwójnie, więc pilnuje tego blokada doradcza (do końca transakcji).
    // Przy wejściu do demo czekamy na trwający reset i sprawdzamy jeszcze raz, czy dane są już świeże:
    // dwie osoby wchodzące w tej samej sekundzie nie skasują sobie nawzajem danych. Seed i cron po prostu
    // się wtedy pomijają.
    if (onlyIfDue) {
      await tx.execute(sql`select pg_advisory_xact_lock(${RESET_LOCK_ID})`);
      const [state] = await tx.select({ resetAt: demoState.resetAt }).from(demoState);
      if (!isDemoResetDue(state?.resetAt ?? null, now)) return { status: "fresh" };
    } else {
      const [{ locked }] = await tx.execute<{ locked: boolean }>(sql`select pg_try_advisory_xact_lock(${RESET_LOCK_ID}) as locked`);
      if (!locked) return { status: "skipped" };
    }

    const demoEmails = DEMO_USERS.map((demo) => demo.email);
    const accounts = await tx.select({ id: user.id, email: user.email }).from(user).where(inArray(user.email, demoEmails));
    if (accounts.length !== DEMO_USERS.length) {
      throw new Error("Brakuje kont demo. Uruchom najpierw `pnpm db:seed`, który je zakłada.");
    }
    const userIds = Object.fromEntries(accounts.map((account) => [account.email, account.id]));

    // Konta demo też wracają do stanu wyjściowego (rola, aktywność), gdyby ktoś je zmienił.
    for (const demo of DEMO_USERS) {
      await tx.update(user).set({ role: demo.role, active: demo.active }).where(eq(user.email, demo.email));
    }

    await tx.delete(lead);
    // Powiadomienia o leadach zniknęły razem z nimi; te bez leada (podsumowania dnia) czyścimy osobno,
    // żeby dzisiejsze podsumowanie policzyło się od nowa na świeżych danych.
    await tx.delete(notification);
    // Rejestr importów też od zera, inaczej po każdym resecie zostawałyby wpisy bez leadów.
    await tx.delete(leadImport);
    // Zespół od nowa: znikają zaproszenia i konta założone z nich przez odwiedzających (sesje kasują się razem z kontem).
    await tx.delete(teamInvite);
    // Linki do zmiany hasła też, żeby link sprzed resetu nie działał już po nim.
    await tx.delete(passwordReset);
    // Limit formularza wyceny też od zera, żeby kolejny odwiedzający mógł go wypróbować.
    await tx.delete(formSubmission);
    await tx.delete(user).where(notInArray(user.email, demoEmails));
    await tx.insert(teamInvite).values(buildDemoInvite(userIds[DEMO_USERS[0].email], now));
    const inserted = await tx
      .insert(lead)
      .values(buildDemoLeads(userIds, now))
      .returning({ id: lead.id, name: lead.name });
    const activity = buildDemoActivity(inserted, userIds, now);
    await tx.insert(leadActivity).values(activity);
    const notifications = buildDemoNotifications(inserted, activity, userIds, now);
    if (notifications.length > 0) await tx.insert(notification).values(notifications);
    await tx.insert(demoState).values({ id: 1, resetAt: now }).onConflictDoUpdate({ target: demoState.id, set: { resetAt: now } });

    return { status: "done", leads: inserted.length, activity: activity.length };
  });
}

/** Zaproszenie wysłane dobę temu, więc na liście widać „link ważny jeszcze 48 h”. */
function buildDemoInvite(managerId: string, now: Date): typeof teamInvite.$inferInsert {
  const createdAt = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return {
    ...DEMO_INVITE,
    // Losowy „skrót”, do którego nie istnieje żaden token, więc tego linku nie da się otworzyć.
    tokenHash: randomBytes(32).toString("hex"),
    invitedBy: managerId,
    createdAt,
    expiresAt: new Date(createdAt.getTime() + INVITE_TTL_HOURS * 60 * 60 * 1000),
  };
}
