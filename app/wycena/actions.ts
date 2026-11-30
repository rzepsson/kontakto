"use server";

import { unstable_rethrow } from "next/navigation";
import { submitPublicLead, type PublicLeadResult } from "@/lib/dal/public-lead";
import { HONEYPOT_FIELD } from "@/lib/public-form";
import { firstName, parseQuoteRequest, quoteValues, type QuoteValues } from "./validation";

// Wysłanie formularza wyceny. Akcja jest publiczna (strona działa bez logowania), dlatego cała
// ochrona przed nadużyciami siedzi w lib/dal/public-lead.ts, a nie tutaj.

export type QuoteState =
  | { status: "sent"; firstName: string; phone: string }
  | {
      status: "error";
      /** Błędy przypisane do pól formularza (klucz = `name` pola). */
      errors?: Record<string, string>;
      /** Błąd ogólny, niezwiązany z konkretnym polem. */
      formError?: string;
      values: QuoteValues;
    }
  | null;

const REJECTED: Record<Extract<PublicLeadResult, { status: "rejected" }>["reason"], string> = {
  too_fast: "Formularz wysłał się zaskakująco szybko. Sprawdź dane i kliknij „Wyślij zapytanie” jeszcze raz.",
  expired: "Formularz był otwarty zbyt długo. Odśwież stronę i wyślij zapytanie ponownie.",
  invalid: "Nie udało się wysłać formularza. Odśwież stronę i spróbuj ponownie.",
  ip_limit: "Z tego połączenia wysłano już kilka zapytań. Spróbuj ponownie za godzinę.",
  global_limit: "Formularz chwilowo nie przyjmuje zgłoszeń. Spróbuj ponownie za jakiś czas.",
};

export async function submitQuoteAction(_prev: QuoteState, formData: FormData): Promise<QuoteState> {
  const values = quoteValues(formData);
  const { data, errors } = parseQuoteRequest(formData);
  if (errors) return { status: "error", errors, values };

  let result: PublicLeadResult;
  try {
    result = await submitPublicLead(data, {
      startToken: String(formData.get("startedAt") ?? ""),
      honeypot: String(formData.get(HONEYPOT_FIELD) ?? ""),
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Zapis zgłoszenia z formularza wyceny nie powiódł się", error);
    return { status: "error", formError: "Nie udało się wysłać zapytania. Spróbuj ponownie za chwilę.", values };
  }

  if (result.status === "rejected") return { status: "error", formError: REJECTED[result.reason], values };
  // „spam” wygląda dla wysyłającego tak samo jak sukces.
  return { status: "sent", firstName: firstName(data.name), phone: data.phone };
}
