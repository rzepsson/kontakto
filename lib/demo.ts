// Konta demo z fikcyjnymi danymi. Zakłada je `pnpm db:seed`, a przyciski
// „Wejdź jako…” na stronie logowania logują na dwa pierwsze z nich.

export const DEMO_USERS = [
  { name: "Ewa Demo", email: "ewa.demo@example.com", role: "manager" },
  { name: "Adam Próbny", email: "adam.probny@example.com", role: "rep" },
  { name: "Kasia Testowa", email: "kasia.testowa@example.com", role: "rep" },
  { name: "Bartek Wzorcowy", email: "bartek.w@example.com", role: "rep" },
] as const;

export type DemoRole = (typeof DEMO_USERS)[number]["role"];

/** Konto, na które loguje przycisk demo danej roli. */
export const DEMO_LOGIN_EMAIL: Record<DemoRole, string> = {
  manager: DEMO_USERS[0].email,
  rep: DEMO_USERS[1].email,
};
