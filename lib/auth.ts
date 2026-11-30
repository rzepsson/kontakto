import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db } from "./db";
import * as schema from "./db/schema";

export const ACCOUNT_INACTIVE = "ACCOUNT_INACTIVE";

export const auth = betterAuth({
  appName: "Kontakto",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    // Konta zakłada szef przez zaproszenie, więc nie ma potrzeby rejestracji samodzielnej.
    disableSignUp: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      role: { type: ["manager", "rep"], required: false, defaultValue: "rep", input: false },
      active: { type: "boolean", required: false, defaultValue: true, input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14, // 14 dni
    updateAge: 60 * 60 * 24, // odświeżaj ważność raz dziennie
  },
  databaseHooks: {
    session: {
      create: {
        // Dezaktywowany użytkownik nie może się zalogować, nawet jak zna hasło.
        before: async (session) => {
          const owner = await db.query.user.findFirst({
            where: (u, { eq }) => eq(u.id, session.userId),
            columns: { active: true },
          });
          if (!owner?.active) {
            throw new APIError("FORBIDDEN", { message: ACCOUNT_INACTIVE });
          }
        },
        // Do kolumny „Ostatnio aktywny” na ekranie Zespół. Raz na logowanie, nie przy każdym żądaniu.
        after: async (session) => {
          await db.update(schema.user).set({ lastLoginAt: new Date() }).where(eq(schema.user.id, session.userId));
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
