import { z } from "zod";
import { leadFields } from "@/app/(app)/_new-lead/validation";
import type { INTERESTS } from "@/lib/leads";

// Walidacja publicznego formularza wyceny. Reguły pól te same co przy ręcznym dodawaniu leada,
// tylko z twardymi limitami długości, bo tu dane wpisuje każdy, a nie zalogowany pracownik.
// Osobny plik (a nie w actions.ts), bo z pliku "use server" można eksportować tylko funkcje asynchroniczne.

/** Wybór na stronie firmy: trzy kafelki jak w projekcie, bez wariantu „PV + magazyn” znanego z CRM. */
export const FORM_INTERESTS = ["Fotowoltaika", "Pompa ciepła", "Magazyn energii"] as const satisfies readonly (typeof INTERESTS)[number][];

const quoteSchema = z.object({
  name: leadFields.name,
  // Reguła telefonu liczy tylko cyfry, więc bez limitu przeszedłby np. megabajt spacji.
  phone: z.string().max(30, "Numer jest za długi.").pipe(leadFields.phone),
  email: z.string().max(254, "Adres e-mail jest za długi.").pipe(leadFields.email),
  city: leadFields.city,
  interest: z
    .enum(FORM_INTERESTS)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  consent: z.literal("on", { error: "Bez tej zgody nie możemy oddzwonić." }),
});

export type QuoteRequest = Omit<z.output<typeof quoteSchema>, "consent">;

/** Pola, które odsyłamy po błędzie, żeby formularz nie wyczyścił się klientowi (React czyści go po akcji). */
export type QuoteValues = Partial<Record<(typeof VALUE_FIELDS)[number], string>>;

const VALUE_FIELDS = ["name", "phone", "email", "city", "interest", "consent"] as const;

/** Dane z formularza albo błędy przypisane do pól (klucz = `name` pola), jak w pozostałych formularzach. */
export function parseQuoteRequest(
  formData: FormData,
): { data: QuoteRequest; errors?: never } | { data?: never; errors: Record<string, string> } {
  const field = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  const parsed = quoteSchema.safeParse({
    name: field("name"),
    phone: field("phone"),
    email: field("email"),
    city: field("city"),
    interest: field("interest"),
    consent: field("consent"),
  });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    // Zły wybór zainteresowania to tylko ręcznie zmieniony formularz; mówimy po ludzku.
    if (errors.interest) errors.interest = "Wybierz jedną z opcji.";
    return { errors };
  }
  const { name, phone, email, city, interest } = parsed.data;
  return { data: { name, phone, email, city, interest } };
}

/** Wpisane wartości do ponownego wyświetlenia po błędzie, przycięte, żeby nie odsyłać megabajtów. */
export function quoteValues(formData: FormData): QuoteValues {
  const values: QuoteValues = {};
  for (const key of VALUE_FIELDS) {
    const value = formData.get(key);
    if (typeof value === "string" && value) values[key] = value.slice(0, 300);
  }
  return values;
}

/** Imię do podziękowania („Dziękujemy, Jan!”): pierwsze słowo z imienia i nazwiska. */
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}
