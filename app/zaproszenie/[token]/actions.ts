"use server";

import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { auth } from "@/lib/auth";
import { acceptInvite, InviteError } from "@/lib/dal/invite";
import { parseAcceptInvite } from "./validation";

export type AcceptState = {
  /** Błędy przypisane do pól formularza (klucz = `name` pola). */
  errors?: Record<string, string>;
  /** Błąd ogólny, niezwiązany z konkretnym polem. */
  formError?: string;
  /** Wpisane imię, żeby nie wracało do wersji z zaproszenia po błędzie (hasła celowo nie odsyłamy). */
  name?: string;
} | null;

/** Zakłada konto z zaproszenia i od razu loguje. Token przychodzi z adresu strony (przypięty przez bind). */
export async function acceptInviteAction(token: string, _prev: AcceptState, formData: FormData): Promise<AcceptState> {
  const name = String(formData.get("name") ?? "");
  const { data, errors } = parseAcceptInvite(formData);
  if (errors) return { errors, name };

  let email: string;
  try {
    ({ email } = await acceptInvite(token, data));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof InviteError) return { formError: error.message, name };
    console.error("Przyjęcie zaproszenia nie powiodło się", error);
    return { formError: "Nie udało się założyć konta. Spróbuj ponownie za chwilę.", name };
  }

  try {
    await auth.api.signInEmail({ body: { email, password: data.password }, headers: await headers() });
  } catch (error) {
    // Konto już jest, więc nic straconego: wystarczy zalogować się zwykłym formularzem.
    console.error("Logowanie po przyjęciu zaproszenia nie powiodło się", error);
    redirect("/login");
  }
  redirect("/dashboard");
}
