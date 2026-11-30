"use server";

import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { auth } from "@/lib/auth";
import { PasswordResetError, resetPassword } from "@/lib/dal/password-reset";
import { parseNewPassword } from "./validation";

export type NewPasswordState = {
  /** Błędy przypisane do pól formularza (klucz = `name` pola). */
  errors?: Record<string, string>;
  /** Błąd ogólny, niezwiązany z konkretnym polem. */
  formError?: string;
} | null;

/** Ustawia nowe hasło z linku i od razu loguje. Token przychodzi z adresu strony (przypięty przez bind). */
export async function newPasswordAction(token: string, _prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const { password, errors } = parseNewPassword(formData);
  if (errors) return { errors };

  let email: string;
  try {
    ({ email } = await resetPassword(token, password));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof PasswordResetError) return { formError: error.message };
    console.error("Zmiana hasła z linku nie powiodła się", error);
    return { formError: "Nie udało się zmienić hasła. Spróbuj ponownie za chwilę." };
  }

  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch (error) {
    // Hasło już jest zmienione, więc wystarczy zalogować się zwykłym formularzem.
    console.error("Logowanie po zmianie hasła nie powiodło się", error);
    redirect("/login");
  }
  redirect("/dashboard");
}
