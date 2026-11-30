import { formatDayTime } from "@/lib/dates";
import type { LeadActivityItem } from "@/lib/dal/lead";
import { STATUS_LABEL, type ActivityData, type LeadSource } from "@/lib/leads";

// Opisy zdarzeń w historii leada.
// Celowo w formie „Kasia Testowa: status Nowy → Kontakt”, a nie „Kasia Testowa zmieniła status”:
// po polsku czasownik w czasie przeszłym ma rodzaj, a z samego imienia i nazwiska nie da się go
// pewnie odgadnąć. Z tego samego powodu nazwiska zostają w mianowniku („nowy handlowiec Kasia Testowa”),
// bo odmiana („do Kasi Testowej”) wymagałaby znajomości rodzaju i reguł odmiany każdego nazwiska.

const CREATED_TEXT: Record<LeadSource, string> = {
  form: "Lead utworzony z formularza na stronie",
  phone: "Lead dodany po telefonie",
  import: "Lead zaimportowany z Excela",
  referral: "Lead dodany z polecenia",
};

/** Tekst wpisu w historii (bez daty). Notatki mają własny wygląd, więc tu ich nie opisujemy. */
export function describeActivity(item: Pick<LeadActivityItem, "type" | "data" | "actor">, now: Date): string {
  // Autor mógł zostać usunięty (actor_id = null), wtedy nie zgadujemy, kto to był.
  const who = item.actor?.name ?? "Usunięte konto";
  const data = item.data as ActivityData | null;

  switch (item.type) {
    case "created": {
      const { source, consent, fileName } = data as Extract<ActivityData, { source: LeadSource }>;
      // Starsze wpisy z importu (np. z danych demo) nie mają nazwy pliku.
      const base = source === "import" && fileName ? `Lead zaimportowany z pliku ${fileName}` : CREATED_TEXT[source];
      const text = base + (consent ? " (zgoda RODO zapisana)" : "");
      return item.actor ? `${text}: ${item.actor.name}` : text;
    }
    case "status_changed": {
      const { from, to } = data as Extract<ActivityData, { from: string }>;
      return `${who}: status ${STATUS_LABEL[from]} → ${STATUS_LABEL[to]}`;
    }
    case "owner_changed": {
      const { ownerName, deactivatedOwner } = data as Extract<ActivityData, { ownerName: string | null }>;
      const text = ownerName ? `${who}: nowy handlowiec ${ownerName}` : `${who}: lead wrócił do puli nieprzypisanych`;
      return deactivatedOwner ? `${text} (konto ${deactivatedOwner} dezaktywowane)` : text;
    }
    case "next_contact_set": {
      const { at } = data as Extract<ActivityData, { at: string | null }>;
      return at ? `${who}: następny kontakt ${formatDayTime(new Date(at), now)}` : `${who}: termin kontaktu usunięty`;
    }
    case "note":
      return `${who}: notatka`;
  }
}
