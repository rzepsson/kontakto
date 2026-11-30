"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { createLead, findLeadByPhone, LeadChangeError, type PhoneDuplicate } from "@/lib/dal/lead";
import { parseNewLead } from "./validation";

// Dodawanie leada (panel na liście i na pipeline). Sprawdzanie danych jest w validation.ts,
// uprawnienia i zapis w lib/dal/lead.ts.

export type NewLeadState = {
  /** Błędy przypisane do pól formularza (klucz = `name` pola). */
  errors?: Record<string, string>;
  /** Błąd ogólny, niezwiązany z konkretnym polem. */
  formError?: string;
} | null;

export async function createLeadAction(_prev: NewLeadState, formData: FormData): Promise<NewLeadState> {
  const { data, errors } = parseNewLead(formData, new Date());
  if (errors) return { errors };

  let id: string;
  try {
    id = await createLead(data);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof LeadChangeError) return { formError: error.message };
    console.error("Dodawanie leada nie powiodło się", error);
    return { formError: "Nie udało się zapisać leada. Spróbuj ponownie." };
  }

  // Po zapisaniu od razu karta nowego leada: tam dzwoni się i dopisuje notatki.
  redirect(`/leady/${id}`);
}

/** Czy ten numer jest już w CRM. Wołane z formularza w trakcie wpisywania, zanim lead zostanie zapisany. */
export async function checkPhoneAction(phone: string): Promise<PhoneDuplicate | null> {
  return findLeadByPhone(String(phone).slice(0, 30));
}
