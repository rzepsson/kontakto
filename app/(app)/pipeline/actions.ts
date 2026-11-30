"use server";

import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { changeLeadStatus, LeadChangeError } from "@/lib/dal/lead";
import { LEAD_STATUSES } from "@/lib/leads";

/** Przeniesienie karty do innej kolumny, czyli zmiana statusu. Uprawnienia sprawdza DAL. */
export async function moveLeadAction(leadId: string, status: string): Promise<{ error: string } | null> {
  const parsed = z.enum(LEAD_STATUSES).safeParse(status);
  if (!parsed.success) return { error: "Nieznany status." };

  try {
    await changeLeadStatus(leadId, parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof LeadChangeError) return { error: error.message };
    console.error("Przeniesienie leada nie powiodło się", error);
    return { error: "Nie udało się przenieść leada. Spróbuj ponownie." };
  }
  // Odświeża tablicę i liczniki w sidebarze (karta przeniesiona do „Umowa” znika z „Zaległych”).
  refresh();
  return null;
}
