"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ACCOUNT_INACTIVE, auth } from "@/lib/auth";
import { DEMO_LOGIN_EMAIL } from "@/lib/demo";
import { resetDemoIfDue } from "@/lib/demo-reset";
import { parseCredentials } from "./credentials";

export type LoginState = {
  /** Błędy przypisane do pól formularza (klucz = `name` pola). */
  errors?: Record<string, string>;
  /** Błąd ogólny, niezwiązany z konkretnym polem. */
  formError?: string;
  /** Wpisany e-mail, żeby nie znikał po nieudanej próbie. */
  email?: string;
} | null;

export async function signInAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const { data, errors } = parseCredentials(formData);
  if (errors) return { errors, email };

  const result = await signIn(data.email, data.password);
  if (result) return { ...result, email };

  redirect("/dashboard");
}

export async function demoSignInAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const role = formData.get("role");
  const password = process.env.DEMO_PASSWORD;

  if (role !== "manager" && role !== "rep") {
    return { formError: "Nieznane konto demo." };
  }
  // Akcję da się wywołać także bez przycisku na stronie, więc tryb demo sprawdzamy też tutaj.
  if (process.env.DEMO_MODE !== "true" || !password) {
    return { formError: "Tryb demo nie jest skonfigurowany na tym serwerze." };
  }

  // Po dłuższej przerwie dane wracają do stanu początkowego, zanim ktoś je zobaczy (lib/demo-reset.ts).
  // Nieudany reset nie blokuje wejścia: lepiej pokazać dane po poprzednim gościu niż błąd.
  try {
    await resetDemoIfDue();
  } catch (error) {
    console.error("Reset demo przy wejściu nie powiódł się", error);
  }

  const result = await signIn(DEMO_LOGIN_EMAIL[role], password);
  if (result) {
    // Użytkownik widzi ogólny komunikat, a w logach zostaje wskazówka dla nas.
    console.error(
      `Logowanie demo (${role}) nie powiodło się. Sprawdź, czy konta istnieją i czy DEMO_PASSWORD ` +
        "zgadza się z hasłem z seeda (`pnpm db:seed` je zsynchronizuje).",
      result,
    );
    return { formError: "Nie udało się wejść do wersji demo. Spróbuj za chwilę." };
  }

  redirect("/dashboard");
}

/** Loguje przez Better Auth (ciasteczko sesji ustawia plugin nextCookies). Zwraca błąd albo null. */
async function signIn(email: string, password: string): Promise<LoginState> {
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
    return null;
  } catch (error) {
    if (isAPIError(error)) {
      if (error.message === ACCOUNT_INACTIVE) {
        return { formError: "To konto zostało dezaktywowane. Skontaktuj się z szefem zespołu." };
      }
      if (error.status === "UNAUTHORIZED" || error.status === "BAD_REQUEST") {
        return { errors: { password: "Nieprawidłowy e-mail lub hasło. Spróbuj ponownie." } };
      }
      if (error.status === "TOO_MANY_REQUESTS") {
        return { formError: "Zbyt wiele prób logowania. Odczekaj chwilę i spróbuj ponownie." };
      }
    }
    console.error("Logowanie nie powiodło się", error);
    return { formError: "Nie udało się zalogować. Spróbuj ponownie za chwilę." };
  }
}
