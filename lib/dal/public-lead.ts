import "server-only";

import { and, count, eq, gt, lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "../db";
import { formSubmission, lead, leadActivity } from "../db/schema";
import { notifyManagers } from "./notifications";
import { checkFormStart, clientIp, FORM_GUARD, hashIp, signFormStart, type FormStartCheck } from "../public-form";

// Lead z publicznego formularza na stronie firmy (/wycena). Bez sesji, więc ta funkcja sama pilnuje
// nadużyć (lib/public-form.ts): odrzuca boty i liczy zgłoszenia na adres IP. Lead trafia do puli
// nieprzypisanych, a szef rozdziela go jak każdy inny.

// Inna liczba niż blokada resetu demo (lib/demo-reset.ts), bo to inna sekcja krytyczna.
const SUBMIT_LOCK_ID = 727_002;

export type PublicLeadInput = {
  name: string;
  phone: string;
  email?: string;
  city?: string;
  interest?: string;
};

export type PublicLeadResult =
  | { status: "created" }
  /** Pułapka zadziałała. Udajemy sukces, żeby bot nie wiedział, co poprawić. */
  | { status: "spam" }
  | { status: "rejected"; reason: Exclude<FormStartCheck, "ok"> | "ip_limit" | "global_limit" };

function formSecret() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("Brak BETTER_AUTH_SECRET, a formularz podpisuje nim czas otwarcia.");
  return secret;
}

/** Podpisany czas otwarcia formularza, do ukrytego pola. */
export function formStartToken(now = new Date()) {
  return signFormStart(now, formSecret());
}

/**
 * Zakłada lead ze źródłem „Formularz”, bez opiekuna, ze zgodą RODO i wpisem w historii, w jednej transakcji.
 * Duplikat numeru nie blokuje zgłoszenia: klient nie powinien się dowiedzieć, czy już jest w CRM,
 * a szef i tak zobaczy powtórkę na liście.
 */
export async function submitPublicLead(
  input: PublicLeadInput,
  guard: { startToken: string; honeypot: string },
): Promise<PublicLeadResult> {
  if (guard.honeypot) return { status: "spam" };

  const secret = formSecret();
  const started = checkFormStart(guard.startToken, new Date(), secret);
  if (started !== "ok") return { status: "rejected", reason: started };

  const ipHash = hashIp(clientIp(await headers()), secret);

  return db.transaction(async (tx) => {
    // Jedno zgłoszenie naraz, żeby kilka równoległych z jednego adresu nie przeszło obok limitu.
    // Formularz dostaje najwyżej kilka zgłoszeń na minutę, więc kolejka niczego nie spowalnia.
    await tx.execute(sql`select pg_advisory_xact_lock(${SUBMIT_LOCK_ID})`);

    // Starsze niż doba nie są już potrzebne do żadnego limitu; sprzątamy przy okazji, bez osobnego crona.
    await tx.delete(formSubmission).where(lt(formSubmission.createdAt, sql`now() - interval '1 day'`));

    const lastHour = gt(formSubmission.createdAt, sql`now() - interval '1 hour'`);
    const [[fromIp], [overall]] = await Promise.all([
      tx.select({ n: count() }).from(formSubmission).where(and(lastHour, eq(formSubmission.ipHash, ipHash))),
      tx.select({ n: count() }).from(formSubmission).where(lastHour),
    ]);
    if (fromIp.n >= FORM_GUARD.perIpPerHour) return { status: "rejected", reason: "ip_limit" } as const;
    if (overall.n >= FORM_GUARD.globalPerHour) {
      // Tyle zgłoszeń w godzinę to prawie na pewno atak, warto, żeby ktoś to zauważył w logach.
      console.warn("Formularz wyceny: osiągnięto globalny limit zgłoszeń na godzinę");
      return { status: "rejected", reason: "global_limit" } as const;
    }

    const [created] = await tx
      .insert(lead)
      .values({
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        city: input.city || null,
        interest: input.interest || null,
        source: "form",
        ownerId: null,
        // Formularz nie przejdzie walidacji bez zaznaczonej zgody, więc zgoda jest zawsze z chwili wysłania.
        consentAt: sql`now()`,
      })
      .returning({ id: lead.id });

    // Bez autora: lead dodał klient, a nie ktoś z zespołu.
    await tx.insert(leadActivity).values({
      leadId: created.id,
      actorId: null,
      type: "created",
      data: { source: "form", consent: true },
    });
    // Lead czeka w puli, więc dowiaduje się o nim każdy szef, który może go przypisać.
    await notifyManagers(tx, {
      type: "new_form_lead",
      leadId: created.id,
      data: { leadName: input.name, interest: input.interest ?? null, city: input.city ?? null },
    });
    await tx.insert(formSubmission).values({ ipHash });
    return { status: "created" } as const;
  });
}
