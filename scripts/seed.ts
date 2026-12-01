// Wgrywa dane demo (fikcyjne): konta zespołu i leady. Uruchamiane przez `pnpm db:seed` po `pnpm db:migrate`.
// Można je puszczać wielokrotnie:
// - istniejącym kontom ustawiamy hasło z DEMO_PASSWORD, bo inaczej po zmianie hasła w .env
//   przyciski demo przestałyby działać,
// - leady i ich historia są za każdym razem wgrywane od nowa (to samo robi reset demo, patrz lib/demo-reset.ts).
import "dotenv/config";
import { auth } from "../lib/auth";
import { DEMO_USERS } from "../lib/demo";
import { resetDemoData } from "../lib/demo-reset";

async function main() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("Ustaw DEMO_PASSWORD (min. 8 znaków) w pliku .env.");
  }

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);

  for (const demo of DEMO_USERS) {
    const existing = await ctx.internalAdapter.findUserByEmail(demo.email);
    if (existing) {
      await ctx.internalAdapter.updatePassword(existing.user.id, hash);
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
    console.log(`+ ${demo.email} (${demo.role})`);
  }

  const result = await resetDemoData();
  // Seed resetuje zawsze, więc „fresh” tu nie wystąpi; zostaje tylko równoległy reset w innym procesie.
  if (result.status !== "done") console.log("= reset demo właśnie trwa w innym procesie, pomijam leady");
  else console.log(`+ leady demo: ${result.leads}, wpisy w historii: ${result.activity}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
