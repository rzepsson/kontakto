import { z } from "zod";
import { newPasswordField, passwordsMatch, PASSWORDS_DIFFER } from "@/lib/password";

// Formularz przyjęcia zaproszenia: imię (szef mógł je wpisać inaczej) i nowe hasło.

const acceptSchema = z
  .object({
    name: z.string().trim().min(2, "Podaj imię i nazwisko.").max(100, "Imię i nazwisko może mieć najwyżej 100 znaków."),
    password: newPasswordField,
    confirm: z.string(),
  })
  .refine(passwordsMatch, PASSWORDS_DIFFER);

export type AcceptInput = { name: string; password: string };

/** Imię i hasło z formularza albo błędy przypisane do pól (po jednym na pole). */
export function parseAcceptInvite(
  formData: FormData,
): { data: AcceptInput; errors?: never } | { data?: never; errors: Record<string, string> } {
  const parsed = acceptSchema.safeParse({
    name: formData.get("name") ?? "",
    password: formData.get("password") ?? "",
    confirm: formData.get("confirm") ?? "",
  });
  if (parsed.success) return { data: { name: parsed.data.name, password: parsed.data.password } };
  return { errors: fieldErrors(parsed.error) };
}

/** Pierwszy błąd każdego pola, pod jego nazwą z formularza. */
function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return errors;
}
