import { z } from "zod";
import { newPasswordField, passwordsMatch, PASSWORDS_DIFFER } from "@/lib/password";

const resetSchema = z.object({ password: newPasswordField, confirm: z.string() }).refine(passwordsMatch, PASSWORDS_DIFFER);

/** Nowe hasło z formularza albo błędy przypisane do pól (po jednym na pole). */
export function parseNewPassword(
  formData: FormData,
): { password: string; errors?: never } | { password?: never; errors: Record<string, string> } {
  const parsed = resetSchema.safeParse({
    password: formData.get("password") ?? "",
    confirm: formData.get("confirm") ?? "",
  });
  if (parsed.success) return { password: parsed.data.password };

  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return { errors };
}
