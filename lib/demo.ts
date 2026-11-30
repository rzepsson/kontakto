// Konta demo z fikcyjnymi danymi. Zakłada je `pnpm db:seed`, a przyciski
// „Wejdź jako…” na stronie logowania logują na dwa pierwsze z nich.

export const DEMO_USERS = [
  { name: "Ewa Demo", email: "ewa.demo@example.com", role: "manager" },
  { name: "Adam Próbny", email: "adam.probny@example.com", role: "rep" },
  { name: "Kasia Testowa", email: "kasia.testowa@example.com", role: "rep" },
  { name: "Bartek Wzorcowy", email: "bartek.w@example.com", role: "rep" },
] as const;

export type DemoRole = (typeof DEMO_USERS)[number]["role"];

/**
 * Co ile minut dane demo wracają do stanu początkowego. Ta wartość trafia do tekstu na stronie logowania;
 * sam harmonogram jest w .github/workflows/reset-demo.yml i trzeba go zmieniać razem z nią.
 */
export const DEMO_RESET_MINUTES = 30;

/** Konto, na które loguje przycisk demo danej roli. */
export const DEMO_LOGIN_EMAIL: Record<DemoRole, string> = {
  manager: DEMO_USERS[0].email,
  rep: DEMO_USERS[1].email,
};
