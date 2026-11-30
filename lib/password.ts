import { z } from "zod";

// Reguły nowego hasła, wspólne dla przyjęcia zaproszenia i zmiany hasła z linku.
// Minimum jak w lib/auth.ts, maksimum to domyślny limit Better Auth, bo konto i tak musi
// dać się potem zalogować przez Better Auth.

export const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

export const newPasswordField = z
  .string()
  .min(PASSWORD_MIN, `Hasło musi mieć co najmniej ${PASSWORD_MIN} znaków.`)
  .max(PASSWORD_MAX, `Hasło może mieć najwyżej ${PASSWORD_MAX} znaków.`);

/** Do `.refine(passwordsMatch, PASSWORDS_DIFFER)`: powtórzone hasło musi być takie samo. */
export function passwordsMatch(data: { password: string; confirm: string }) {
  return data.password === data.confirm;
}

/** Błąd różnych haseł pokazujemy przy polu powtórzenia, bo to je trzeba poprawić. */
export const PASSWORDS_DIFFER: { path: string[]; message: string } = { path: ["confirm"], message: "Hasła się różnią." };
