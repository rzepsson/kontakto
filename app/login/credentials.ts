import { z } from "zod";

// Walidacja jest w osobnym pliku, bo z pliku "use server" można eksportować
// tylko funkcje asynchroniczne, a tak da się ją też łatwo przetestować.

const credentialsSchema = z.object({
  email: z.string().trim().min(1, "Podaj adres e-mail.").pipe(z.email("Nieprawidłowy adres e-mail.")),
  password: z.string().min(1, "Podaj hasło."),
});

export type Credentials = z.infer<typeof credentialsSchema>;

/** Dane logowania z formularza albo błędy przypisane do pól (po jednym na pole). */
export function parseCredentials(
  formData: FormData,
): { data: Credentials; errors?: never } | { data?: never; errors: Record<string, string> } {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
  });
  if (parsed.success) return { data: parsed.data };

  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return { errors };
}
