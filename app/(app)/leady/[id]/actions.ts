"use server";

import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { atLocalTime, parseLocalDateTime, toLocalInputValue } from "@/lib/dates";
import { addLeadNote, assignLead, changeLeadStatus, getLead, LeadChangeError, setNextContact } from "@/lib/dal/lead";
import { LEAD_STATUSES } from "@/lib/leads";

// Akcje karty leada. Same tylko sprawdzają dane z formularza; uprawnienia i zapis są w lib/dal/lead.ts.
// Każda zwraca błąd do pokazania przy formularzu albo null, a po udanej zmianie odświeża stronę
// (refresh), żeby przeliczyły się też liczniki w sidebarze.

export type ActionResult = { error: string } | { ok: true } | null;

export async function changeStatusAction(leadId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const status = z.enum(LEAD_STATUSES).safeParse(formData.get("status"));
  if (!status.success) return { error: "Nieznany status." };

  return run(() => changeLeadStatus(leadId, status.data));
}

export async function rescheduleAction(leadId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const when = formData.get("when");
  const now = new Date();

  let at: Date | null;
  if (when === "custom") {
    at = parseLocalDateTime(String(formData.get("at") ?? ""));
    if (!at) return { error: "Wybierz datę i godzinę." };
  } else {
    const days = when === "tomorrow" ? 1 : when === "in3days" ? 3 : null;
    if (days === null) return { error: "Nieznany termin." };
    // „Jutro” i „Za 3 dni” zostawiają umówioną godzinę, tylko przesuwają dzień.
    const found = await getLead(leadId);
    const current = found?.access === "granted" ? found.lead.nextContactAt : null;
    at = atLocalTime(now, days, current ? toLocalInputValue(current).slice(11) : "9:00");
  }

  return run(() => setNextContact(leadId, at));
}

const noteSchema = z.object({
  body: z.string().trim().min(1, "Wpisz treść notatki.").max(5000, "Notatka może mieć najwyżej 5000 znaków."),
  nextContactAt: z.string().optional(),
});

export async function addNoteAction(leadId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = noteSchema.safeParse({
    body: formData.get("body") ?? "",
    nextContactAt: formData.get("nextContactAt") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let nextContactAt: Date | undefined;
  if (parsed.data.nextContactAt) {
    const at = parseLocalDateTime(parsed.data.nextContactAt);
    if (!at) return { error: "Nieprawidłowy termin następnego kontaktu." };
    nextContactAt = at;
  }

  return run(() => addLeadNote(leadId, parsed.data.body, nextContactAt));
}

export async function assignAction(leadId: string, ownerId: string | null): Promise<ActionResult> {
  return run(() => assignLead(leadId, ownerId));
}

// Znane błędy z DAL (brak dostępu, nieistniejący lead) pokazujemy przy formularzu. Pozostałe, np. awaria
// bazy, tylko logujemy, a użytkownik dostaje ogólny komunikat, bez szczegółów technicznych.
async function run(change: () => Promise<void>): Promise<ActionResult> {
  try {
    await change();
  } catch (error) {
    // Przekierowanie na /login po wygaśnięciu sesji też jest w Next wyjątkiem, nie może tu utknąć.
    unstable_rethrow(error);
    if (error instanceof LeadChangeError) return { error: error.message };
    console.error("Zmiana leada nie powiodła się", error);
    return { error: "Nie udało się zapisać zmiany. Spróbuj ponownie." };
  }
  refresh();
  return { ok: true };
}
