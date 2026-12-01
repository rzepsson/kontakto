import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db } from "../db";
import { lead, leadActivity, user } from "../db/schema";
import { phoneKey, type ActivityData, type ActivityType, type LeadSource, type LeadStatus } from "../leads";
import { notifyUser, resolveFormLeadNotifications } from "./notifications";
import { getCurrentUser, type CurrentUser } from "./user";

// Jeden lead: karta, jego historia i wszystkie zmiany. Każda funkcja sama sprawdza uprawnienia,
// więc akcja serwerowa nie może ich pominąć, nawet gdy ktoś wyśle formularz z cudzym id.

export type LeadDetails = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  interest: string | null;
  status: LeadStatus;
  source: LeadSource;
  nextContactAt: Date | null;
  nextContactNote: string | null;
  offerValue: number | null;
  consentAt: Date | null;
  createdAt: Date;
  owner: { id: string; name: string } | null;
};

export type LeadActivityItem = {
  id: string;
  type: ActivityType;
  body: string | null;
  data: ActivityData | null;
  createdAt: Date;
  actor: { name: string } | null;
};

/** Błąd, którego treść można pokazać użytkownikowi (np. brak dostępu). Inne błędy zostają w logach. */
export class LeadChangeError extends Error {}

/** `null` = taki lead nie istnieje, `denied` = istnieje, ale należy do innego handlowca. */
export type LeadLookup = { access: "granted"; lead: LeadDetails } | { access: "denied" } | null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const owner = alias(user, "owner");

export const getLead = cache(async (id: string): Promise<LeadLookup> => {
  // Zły format id to po prostu „nie ma takiego leada”, a nie błąd bazy.
  if (!UUID.test(id)) return null;
  const currentUser = await getCurrentUser();

  const [row] = await db
    .select({
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      city: lead.city,
      interest: lead.interest,
      status: lead.status,
      source: lead.source,
      nextContactAt: lead.nextContactAt,
      nextContactNote: lead.nextContactNote,
      offerValue: lead.offerValue,
      consentAt: lead.consentAt,
      createdAt: lead.createdAt,
      ownerId: lead.ownerId,
      ownerName: owner.name,
    })
    .from(lead)
    .leftJoin(owner, eq(owner.id, lead.ownerId))
    .where(eq(lead.id, id));

  if (!row) return null;
  if (!canAccess(currentUser, row.ownerId)) return { access: "denied" };

  const { ownerId, ownerName, ...details } = row;
  return {
    access: "granted",
    lead: { ...details, owner: ownerId && ownerName ? { id: ownerId, name: ownerName } : null },
  };
});

/** Historia leada, od najnowszych. Pusta, gdy użytkownik nie ma do niego dostępu. */
export async function getLeadActivity(id: string): Promise<LeadActivityItem[]> {
  const found = await getLead(id);
  if (found?.access !== "granted") return [];

  const actor = alias(user, "actor");
  const rows = await db
    .select({
      id: leadActivity.id,
      type: leadActivity.type,
      body: leadActivity.body,
      data: leadActivity.data,
      createdAt: leadActivity.createdAt,
      actorName: actor.name,
    })
    .from(leadActivity)
    .leftJoin(actor, eq(actor.id, leadActivity.actorId))
    .where(eq(leadActivity.leadId, id))
    .orderBy(desc(leadActivity.createdAt), desc(leadActivity.id))
    .limit(200);

  return rows.map(({ actorName, ...row }) => ({ ...row, actor: actorName ? { name: actorName } : null }));
}

/**
 * Komu szef może przypisać lead: aktywni handlowcy, alfabetycznie.
 * `cache`, bo lista leadów pyta o nich dwa razy: dla przycisku „Dodaj lead” w nagłówku i dla tego na telefonie.
 */
export const getAssignableUsers = cache(async (): Promise<{ id: string; name: string }[]> => {
  const currentUser = await getCurrentUser();
  if (currentUser.role !== "manager") return [];

  return db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(and(eq(user.role, "rep"), eq(user.active, true)))
    .orderBy(user.name);
});

/**
 * Lead z tym samym numerem telefonu (do ostrzeżenia w formularzu dodawania).
 * Handlowiec dowie się, że numer jest zajęty i kto prowadzi tego klienta, ale nazwiska klienta
 * ani linku do cudzego leada nie dostanie, tak samo jak na liście.
 */
export type PhoneDuplicate =
  | { visible: true; id: string; name: string; status: LeadStatus; ownerName: string | null }
  | { visible: false; ownerName: string | null };

export async function findLeadByPhone(phone: string): Promise<PhoneDuplicate | null> {
  const key = phoneKey(phone);
  // Poniżej 7 cyfr to jeszcze niepełny numer, nie ma czego szukać.
  if (key.length < 7) return null;
  const currentUser = await getCurrentUser();

  const [match] = await db
    .select({ id: lead.id, name: lead.name, status: lead.status, ownerId: lead.ownerId, ownerName: owner.name })
    .from(lead)
    .leftJoin(owner, eq(owner.id, lead.ownerId))
    // Porównanie końcówki numeru korzysta z indeksu trigramowego na phone_digits (migracja 0003).
    .where(sql`${lead.phoneDigits} like ${`%${key}`}`)
    .orderBy(desc(lead.createdAt))
    .limit(1);

  if (!match) return null;
  if (!canAccess(currentUser, match.ownerId)) return { visible: false, ownerName: match.ownerName };
  return { visible: true, id: match.id, name: match.name, status: match.status, ownerName: match.ownerName };
}

// --- Zmiany ---
// Każda zmiana i jej wpis w historii idą w jednej transakcji: albo zapisze się jedno i drugie, albo nic.
// Wiersz leada blokujemy (SELECT … FOR UPDATE), więc gdy dwie osoby zmienią status naraz,
// druga zobaczy już stan po pierwszej, a historia pokaże prawdziwe „z → na”.

export async function changeLeadStatus(id: string, status: LeadStatus) {
  await withLeadForUpdate(id, async ({ tx, currentUser, current }) => {
    if (current.status === status) return;
    await tx.update(lead).set({ status }).where(eq(lead.id, id));
    await tx.insert(leadActivity).values({
      leadId: id,
      actorId: currentUser.id,
      type: "status_changed",
      data: { from: current.status, to: status },
    });
  });
}

/** Ustawia (albo czyści, gdy `at` = null) termin następnego kontaktu. */
export async function setNextContact(id: string, at: Date | null) {
  await withLeadForUpdate(id, async ({ tx, currentUser }) => {
    await tx.update(lead).set({ nextContactAt: at }).where(eq(lead.id, id));
    await tx.insert(leadActivity).values({
      leadId: id,
      actorId: currentUser.id,
      type: "next_contact_set",
      data: { at: at?.toISOString() ?? null },
    });
  });
}

/** Notatka z rozmowy, opcjonalnie od razu z nowym terminem kontaktu (jak w formularzu na karcie). */
export async function addLeadNote(id: string, body: string, nextContactAt?: Date) {
  await withLeadForUpdate(id, async ({ tx, currentUser }) => {
    await tx.insert(leadActivity).values({ leadId: id, actorId: currentUser.id, type: "note", body });
    if (nextContactAt) {
      // Treść notatki staje się opisem kontaktu, który widać w czerwonej ramce, gdy termin minie.
      await tx.update(lead).set({ nextContactAt, nextContactNote: body }).where(eq(lead.id, id));
      await tx.insert(leadActivity).values({
        leadId: id,
        actorId: currentUser.id,
        type: "next_contact_set",
        data: { at: nextContactAt.toISOString() },
      });
    }
  });
}

/** Przypisanie leada do handlowca (albo z powrotem do puli, gdy `ownerId` = null). Tylko szef. */
export async function assignLead(id: string, ownerId: string | null) {
  const currentUser = await getCurrentUser();
  if (currentUser.role !== "manager") throw new LeadChangeError("Tylko szef zespołu może przypisywać leady.");

  let ownerName: string | null = null;
  if (ownerId) {
    const target = (await getAssignableUsers()).find((candidate) => candidate.id === ownerId);
    if (!target) throw new LeadChangeError("Lead można przypisać tylko aktywnemu handlowcowi.");
    ownerName = target.name;
  }

  await withLeadForUpdate(id, async ({ tx, current }) => {
    if (current.ownerId === ownerId) return;
    await tx.update(lead).set({ ownerId }).where(eq(lead.id, id));
    await tx.insert(leadActivity).values({
      leadId: id,
      actorId: currentUser.id,
      type: "owner_changed",
      data: { ownerName },
    });
    if (ownerId) {
      await resolveFormLeadNotifications(tx, id);
      await notifyUser(tx, {
        userId: ownerId,
        type: "assigned",
        leadId: id,
        data: { leadName: current.name, interest: current.interest, actorName: currentUser.name },
      });
    }
  });
}

export type NewLead = {
  name: string;
  phone: string;
  email?: string;
  city?: string;
  interest?: string;
  /** Tylko szef może wskazać handlowca. Lead dodany przez handlowca jest zawsze jego. */
  ownerId?: string | null;
  nextContactAt?: Date;
  note?: string;
};

/**
 * Nowy lead wpisany ręcznie (np. po telefonie od klienta), razem z historią: kto go dodał,
 * komu przypisano, kiedy kontakt i notatka z rozmowy. Zwraca id nowego leada.
 */
export async function createLead(input: NewLead): Promise<string> {
  const currentUser = await getCurrentUser();

  let owner: { id: string; name: string } | null = null;
  if (currentUser.role === "rep") {
    owner = { id: currentUser.id, name: currentUser.name };
  } else if (input.ownerId) {
    owner = (await getAssignableUsers()).find((candidate) => candidate.id === input.ownerId) ?? null;
    if (!owner) throw new LeadChangeError("Lead można przypisać tylko aktywnemu handlowcowi.");
  }

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(lead)
      .values({
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        city: input.city || null,
        interest: input.interest || null,
        // Ręcznie dodawane leady to prawie zawsze telefon od klienta.
        source: "phone",
        ownerId: owner?.id ?? null,
        nextContactAt: input.nextContactAt ?? null,
        nextContactNote: input.nextContactAt ? input.note || null : null,
      })
      .returning({ id: lead.id });

    const actorId = currentUser.id;
    const history: (typeof leadActivity.$inferInsert)[] = [
      { leadId: created.id, actorId, type: "created", data: { source: "phone", consent: false } },
    ];
    // Wpis o przypisaniu tylko wtedy, gdy szef wskazał kogoś innego. Handlowiec dodaje leady dla siebie.
    if (owner && owner.id !== actorId) {
      history.push({ leadId: created.id, actorId, type: "owner_changed", data: { ownerName: owner.name } });
      await notifyUser(tx, {
        userId: owner.id,
        type: "assigned",
        leadId: created.id,
        data: { leadName: input.name, interest: input.interest || null, actorName: currentUser.name },
      });
    }
    if (input.nextContactAt) {
      history.push({ leadId: created.id, actorId, type: "next_contact_set", data: { at: input.nextContactAt.toISOString() } });
    }
    if (input.note) history.push({ leadId: created.id, actorId, type: "note", body: input.note });

    // Osobne inserty zamiast jednego, żeby clock_timestamp() ułożył wpisy w tej kolejności.
    for (const entry of history) await tx.insert(leadActivity).values(entry);
    return created.id;
  });
}

// Szef może wszystko, handlowiec tylko swoje leady. Nieprzypisane są wyłącznie dla szefa.
function canAccess(currentUser: CurrentUser, ownerId: string | null) {
  return currentUser.role === "manager" || ownerId === currentUser.id;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Otwiera transakcję, blokuje wiersz leada i sprawdza uprawnienia na jego aktualnym stanie. */
async function withLeadForUpdate(
  id: string,
  change: (context: {
    tx: Transaction;
    currentUser: CurrentUser;
    current: { status: LeadStatus; ownerId: string | null; name: string; interest: string | null };
  }) => Promise<void>,
) {
  if (!UUID.test(id)) throw new LeadChangeError("Nie ma takiego leada.");
  const currentUser = await getCurrentUser();

  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: lead.status, ownerId: lead.ownerId, name: lead.name, interest: lead.interest })
      .from(lead)
      .where(eq(lead.id, id))
      .for("update");

    if (!current) throw new LeadChangeError("Nie ma takiego leada.");
    if (!canAccess(currentUser, current.ownerId)) throw new LeadChangeError("Nie masz dostępu do tego leada.");
    await change({ tx, currentUser, current });
  });
}
