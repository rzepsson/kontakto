import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "../auth";

// lib/dal to warstwa dostępu do danych: strony i akcje nie pytają bazy ani sesji bezpośrednio,
// tylko przez funkcje z tego folderu. Tu sprawdzamy uprawnienia i zwracamy tylko pola potrzebne interfejsowi.
//
// `server-only` jest tutaj, a nie w lib/auth.ts, bo lib/auth.ts importuje też
// skrypt seed uruchamiany zwykłym Node, gdzie ten import rzuciłby błędem.

export type UserRole = "manager" | "rep";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

/**
 * Zalogowany użytkownik albo przekierowanie na /login.
 * `cache` sprawia, że w jednym żądaniu sesja jest czytana z bazy tylko raz,
 * nawet jeśli wywoła to kilka komponentów.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const session = await auth.api.getSession({ headers: await headers() });

  // Konto mogło zostać dezaktywowane już po zalogowaniu, więc sama ważna sesja nie wystarcza.
  if (!session || !session.user.active) redirect("/login");

  // W bazie rola jest NOT NULL z domyślnym "rep"; Better Auth typuje ją jako opcjonalną,
  // bo w konfiguracji ma `required: false` (inaczej wymagałby jej przy tworzeniu konta).
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role ?? "rep" };
});
