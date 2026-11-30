import { eq, inArray, sql } from "drizzle-orm";
import { db } from "./db";
import { lead, leadActivity, leadImport, user } from "./db/schema";
import { DEMO_USERS } from "./demo";
import { buildDemoActivity, buildDemoLeads } from "./demo-leads";

// Przywraca dane demo do stanu początkowego: kasuje wszystkie leady (historia znika razem z nimi)
// i wgrywa fikcyjne od nowa, z terminami liczonymi od „teraz”. Używa go `pnpm db:seed` i endpoint
// /api/cron/reset-demo, który co pół godziny woła harmonogram.
//
// Bez `server-only`, bo importuje go też skrypt seed uruchamiany zwykłym Node.

// Dowolna stała liczba, byle ta sama przy każdym resecie: po niej Postgres rozpoznaje „naszą” blokadę.
const RESET_LOCK_ID = 727_001;

export type DemoResetResult = { status: "done"; leads: number; activity: number } | { status: "skipped" };

export async function resetDemoData(now = new Date()): Promise<DemoResetResult> {
  return db.transaction(async (tx) => {
    // Dwa resety naraz (np. GitHub i Vercel w tej samej minucie) wgrałyby dane podwójnie.
    // Blokada doradcza trwa do końca transakcji; drugi reset po prostu się pomija.
    const [{ locked }] = await tx.execute<{ locked: boolean }>(sql`select pg_try_advisory_xact_lock(${RESET_LOCK_ID}) as locked`);
    if (!locked) return { status: "skipped" };

    const demoEmails = DEMO_USERS.map((demo) => demo.email);
    const accounts = await tx.select({ id: user.id, email: user.email }).from(user).where(inArray(user.email, demoEmails));
    if (accounts.length !== DEMO_USERS.length) {
      throw new Error("Brakuje kont demo. Uruchom najpierw `pnpm db:seed`, który je zakłada.");
    }
    const userIds = Object.fromEntries(accounts.map((account) => [account.email, account.id]));

    // Konta demo też wracają do stanu wyjściowego (rola, aktywność), gdyby ktoś je zmienił.
    for (const demo of DEMO_USERS) {
      await tx.update(user).set({ role: demo.role, active: true }).where(eq(user.email, demo.email));
    }

    await tx.delete(lead);
    // Rejestr importów też od zera, inaczej po każdym resecie zostawałyby wpisy bez leadów.
    await tx.delete(leadImport);
    const inserted = await tx
      .insert(lead)
      .values(buildDemoLeads(userIds, now))
      .returning({ id: lead.id, name: lead.name });
    const activity = buildDemoActivity(inserted, userIds, now);
    await tx.insert(leadActivity).values(activity);

    return { status: "done", leads: inserted.length, activity: activity.length };
  });
}
