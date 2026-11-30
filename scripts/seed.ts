// Wgrywa dane demo (fikcyjne): konta zespołu i leady. Uruchamiane przez `pnpm db:seed` po `pnpm db:migrate`.
// Można je puszczać wielokrotnie:
// - istniejącym kontom ustawiamy hasło z DEMO_PASSWORD, bo inaczej po zmianie hasła w .env
//   przyciski demo przestałyby działać,
// - leady i ich historia są za każdym razem kasowane i wgrywane od nowa (to samo zrobi nocny reset demo).
import "dotenv/config";
import { auth } from "../lib/auth";
import { db } from "../lib/db";
import { lead, leadActivity } from "../lib/db/schema";
import { DEMO_USERS } from "../lib/demo";
import { buildDemoActivity, buildDemoLeads } from "../lib/demo-leads";

async function main() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("Ustaw DEMO_PASSWORD (min. 8 znaków) w pliku .env.");
  }

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);
  const userIds: Record<string, string> = {};

  for (const demo of DEMO_USERS) {
    const existing = await ctx.internalAdapter.findUserByEmail(demo.email);
    if (existing) {
      await ctx.internalAdapter.updatePassword(existing.user.id, hash);
      userIds[demo.email] = existing.user.id;
      console.log(`= ${demo.email} już istnieje, hasło zaktualizowane`);
      continue;
    }
    const user = await ctx.internalAdapter.createUser(
      { name: demo.name, email: demo.email, emailVerified: true, role: demo.role },
      { method: "admin" },
    );
    await ctx.internalAdapter.linkAccount({
      userId: user.id,
      providerId: "credential",
      accountId: user.id,
      password: hash,
    });
    userIds[demo.email] = user.id;
    console.log(`+ ${demo.email} (${demo.role})`);
  }

  const now = new Date();
  const { leadCount, activityCount } = await db.transaction(async (tx) => {
    // Historia znika razem z leadami (ON DELETE CASCADE).
    await tx.delete(lead);
    const inserted = await tx
      .insert(lead)
      .values(buildDemoLeads(userIds, now))
      .returning({ id: lead.id, name: lead.name });
    const activity = buildDemoActivity(inserted, userIds, now);
    await tx.insert(leadActivity).values(activity);
    return { leadCount: inserted.length, activityCount: activity.length };
  });
  console.log(`+ leady demo: ${leadCount}, wpisy w historii: ${activityCount}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
