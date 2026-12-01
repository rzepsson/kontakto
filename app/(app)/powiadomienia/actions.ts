"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/dal/notifications";
import { describeNotification } from "@/lib/notifications";

// Akcje ekranu powiadomień. Czyje to powiadomienie, sprawdza lib/dal/notifications.ts.

/** Kliknięcie powiadomienia: oznacza je jako przeczytane i przenosi tam, czego dotyczy (zwykle karta leada). */
export async function openNotificationAction(id: string) {
  // Zły format to po prostu „nie ma takiego”, bez pytania bazy.
  const found = z.uuid().safeParse(id).success ? await markNotificationRead(id) : null;
  // Samo przekierowanie nie przerysowuje wspólnego layoutu, a licznik w sidebarze musi zmaleć.
  refresh();
  redirect(found ? describeNotification(found, new Date()).href : "/powiadomienia");
}

export async function markAllReadAction() {
  await markAllNotificationsRead();
  // Lista i licznik w sidebarze od razu bez kropek.
  refresh();
}
