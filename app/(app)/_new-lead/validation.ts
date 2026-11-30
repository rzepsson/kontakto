import { z } from "zod";
import { parseLocalDateTime } from "@/lib/dates";
import { INTERESTS } from "@/lib/leads";

// Walidacja formularza „Nowy lead”. Osobny plik (a nie w actions.ts), bo z pliku "use server"
// można eksportować tylko funkcje asynchroniczne, a tak da się ją przetestować bez serwera.

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => value || undefined);

/**
 * Reguły pól wspólne dla formularza i importu z Excela (app/(app)/import), żeby lead z pliku
 * przechodził dokładnie te same sprawdzenia co wpisany ręcznie.
 */
export const leadFields = {
  name: z.string().trim().min(2, "Podaj imię i nazwisko.").max(120, "Najwyżej 120 znaków."),
  phone: z
    .string()
    .trim()
    .min(1, "Podaj numer telefonu.")
    .regex(/^[+\d\s()-]+$/, "Numer może zawierać tylko cyfry, spacje, +, - i nawiasy.")
    .refine((phone) => {
      const digits = phone.replace(/\D/g, "").length;
      return digits >= 9 && digits <= 15;
    }, "Numer powinien mieć od 9 do 15 cyfr."),
  email: z
    .string()
    .trim()
    .transform((value) => value || undefined)
    .pipe(z.email("Nieprawidłowy adres e-mail.").optional()),
  city: optionalText(100, "Najwyżej 100 znaków."),
  note: optionalText(5000, "Notatka może mieć najwyżej 5000 znaków."),
};

const newLeadSchema = z.object({
  name: leadFields.name,
  phone: leadFields.phone,
  email: leadFields.email,
  city: leadFields.city,
  interest: z
    .enum(INTERESTS)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  ownerId: z.string().transform((value) => value || null),
  nextContactAt: z.string(),
  note: leadFields.note,
});

export type NewLeadInput = Omit<z.output<typeof newLeadSchema>, "nextContactAt"> & { nextContactAt?: Date };

/** Dane z formularza albo błędy przypisane do pól (klucz = `name` pola), jak przy logowaniu. */
export function parseNewLead(
  formData: FormData,
  now: Date,
): { data: NewLeadInput; errors?: never } | { data?: never; errors: Record<string, string> } {
  const field = (name: string) => String(formData.get(name) ?? "");
  const parsed = newLeadSchema.safeParse({
    name: field("name"),
    phone: field("phone"),
    email: field("email"),
    city: field("city"),
    interest: field("interest"),
    ownerId: field("ownerId"),
    nextContactAt: field("nextContactAt"),
    note: field("note"),
  });

  const errors: Record<string, string> = {};
  for (const issue of parsed.error?.issues ?? []) {
    errors[String(issue.path[0])] ??= issue.message;
  }

  // Termin sprawdzamy osobno, bo zależy od „teraz”. Kilka minut luzu na wypełnianie formularza.
  let nextContactAt: Date | undefined;
  const rawDate = field("nextContactAt");
  if (rawDate) {
    const at = parseLocalDateTime(rawDate);
    if (!at) errors.nextContactAt = "Nieprawidłowa data.";
    else if (at.getTime() < now.getTime() - 5 * 60 * 1000) errors.nextContactAt = "Termin nie może być w przeszłości.";
    else nextContactAt = at;
  }

  if (!parsed.success || Object.keys(errors).length > 0) return { errors };
  return { data: { ...parsed.data, nextContactAt } };
}
