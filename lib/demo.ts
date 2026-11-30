// Konta demo z fikcyjnymi danymi. Zakłada je `pnpm db:seed`, a przyciski
// „Wejdź jako…” na stronie logowania logują na dwa pierwsze z nich.

export const DEMO_USERS = [
  { name: "Ewa Demo", email: "ewa.demo@example.com", role: "manager", active: true },
  { name: "Adam Próbny", email: "adam.probny@example.com", role: "rep", active: true },
  { name: "Kasia Testowa", email: "kasia.testowa@example.com", role: "rep", active: true },
  { name: "Bartek Wzorcowy", email: "bartek.w@example.com", role: "rep", active: true },
  // Były handlowiec, żeby na ekranie Zespół było widać, jak wygląda konto dezaktywowane.
  { name: "Marek Były", email: "marek.b@example.com", role: "rep", active: false },
] as const;

/** Oczekujące zaproszenie w danych demo. Linku nikt nie zna (w bazie jest tylko skrót tokenu), ma tylko wisieć na liście. */
export const DEMO_INVITE = { name: "Ola Przyszła", email: "ola.p@example.com", role: "rep" } as const;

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

/** Konta, na które logują przyciski demo. W trybie demo nie da się ich dezaktywować ani zmienić im roli. */
export function isDemoLoginAccount(email: string) {
  return Object.values(DEMO_LOGIN_EMAIL).includes(email);
}
