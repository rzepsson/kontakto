// Zakłada konta demo (dane fikcyjne). Uruchamiane przez `pnpm db:seed` po `pnpm db:migrate`.
// Można je puszczać wielokrotnie: istniejące konta są pomijane.
import "dotenv/config";
import { auth } from "../lib/auth";
import { DEMO_USERS } from "../lib/demo";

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
      console.log(`= ${demo.email} już istnieje`);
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
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
