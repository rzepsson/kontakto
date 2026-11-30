import { z } from "zod";
import type { NewInvite } from "@/lib/dal/team";

// Walidacja formularza zaproszenia. W osobnym pliku, bo z pliku "use server" można eksportować
// tylko funkcje asynchroniczne, a tak da się ją też łatwo przetestować.

const inviteSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Podaj imię i nazwisko.")
    .max(100, "Imię i nazwisko może mieć najwyżej 100 znaków."),
  email: z
    .string()
    .trim()
    .min(1, "Podaj adres e-mail.")
    .max(200, "Adres e-mail jest za długi.")
    .pipe(z.email("Nieprawidłowy adres e-mail.")),
  role: z.enum(["rep", "manager"], "Wybierz rolę."),
});

/** Dane zaproszenia z formularza albo błędy przypisane do pól (po jednym na pole). */
export function parseInvite(
  formData: FormData,
): { data: NewInvite; errors?: never } | { data?: never; errors: Record<string, string> } {
  const parsed = inviteSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    role: formData.get("role") ?? "",
  });
  if (parsed.success) return { data: { ...parsed.data, email: parsed.data.email.toLowerCase() } };

  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return { errors };
}
