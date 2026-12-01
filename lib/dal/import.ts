import "server-only";

import { randomUUID } from "node:crypto";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../db";
import { lead, leadActivity, leadImport, user } from "../db/schema";
import { phoneKey, type LeadStatus } from "../leads";
import { getAssignableUsers, LeadChangeError } from "./lead";
import { notifyUser } from "./notifications";
import { getCurrentUser, type CurrentUser } from "./user";

// Import leadów z Excela/CSV. Importuje tylko szef: to on rozdziela leady, a handlowiec z dostępem
// do importu mógłby dopisać sobie dowolne kontakty z pominięciem puli.

/** Czy zalogowany użytkownik może importować (do pokazania przycisku i strony). */
export async function canImport() {
  return (await getCurrentUser()).role === "manager";
}

async function assertCanImport(): Promise<CurrentUser> {
  const currentUser = await getCurrentUser();
  if (currentUser.role !== "manager") throw new LeadChangeError("Import leadów jest dostępny tylko dla szefa zespołu.");
  return currentUser;
}

/** Lead, który już ma dany numer (klucz = ostatnie 9 cyfr, jak w phoneKey()). */
export type ExistingLead = { key: string; id: string; name: string; status: LeadStatus; ownerName: string | null };

const owner = alias(user, "owner");
const phoneKeySql = sql<string>`right(${lead.phoneDigits}, 9)`;

/**
 * Leady z numerami z importowanego pliku, po jednym na numer (najnowszy).
 * Cała paczka jednym zapytaniem po indeksie lead_phone_key_idx: przy 200 tys. leadów i 1000 numerów
 * ok. 6 ms, a przez indeks trigramowy (`like any`) prawie sekunda.
 */
export async function findExistingPhones(keys: string[]): Promise<ExistingLead[]> {
  await assertCanImport();
  if (keys.length === 0) return [];

  return db
    .selectDistinctOn([phoneKeySql], {
      key: phoneKeySql,
      id: lead.id,
      name: lead.name,
      status: lead.status,
      ownerName: owner.name,
    })
    .from(lead)
    .leftJoin(owner, eq(owner.id, lead.ownerId))
    .where(inArray(phoneKeySql, keys))
    .orderBy(phoneKeySql, desc(lead.createdAt), asc(lead.id));
}

export type ImportLeadRow = {
  /** Numer wiersza w pliku, po nim przychodzą decyzje „Dodaj mimo to”. */
  row: number;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  interest?: string;
  status: LeadStatus;
  note?: string;
};

export type ImportLeadsInput = {
  fileName: string;
  /** Niepuste wiersze z danymi w pliku. */
  rowCount: number;
  skippedInvalid: number;
  /** Powtórki numeru w samym pliku, które szef zostawił pominięte (odsiane przed wywołaniem). */
  skippedFileDuplicates: number;
  rows: ImportLeadRow[];
  /** Wiersze z numerem, który już jest w CRM, a szef i tak chce je dodać. */
  addAnyway: ReadonlySet<number>;
  /** Handlowiec dla wszystkich leadów z importu albo null = pula nieprzypisanych. */
  ownerId: string | null;
};

export type ImportResult = { imported: number; skippedDuplicates: number; skippedInvalid: number };

// Stała liczba identyfikująca blokadę importu (jak RESET_LOCK_ID w lib/demo-reset.ts).
const IMPORT_LOCK_ID = 727_002;

/**
 * Zapisuje leady z importu: wszystkie albo żadnego, razem z wpisami w historii i rekordem importu.
 * Duplikaty sprawdzamy jeszcze raz w transakcji, bo od podglądu ktoś mógł dodać lead z tym numerem.
 */
export async function importLeads(input: ImportLeadsInput): Promise<ImportResult> {
  const currentUser = await assertCanImport();

  let assignee: { id: string; name: string } | null = null;
  if (input.ownerId) {
    assignee = (await getAssignableUsers()).find((candidate) => candidate.id === input.ownerId) ?? null;
    if (!assignee) throw new LeadChangeError("Leady można przypisać tylko aktywnemu handlowcowi.");
  }

  return db.transaction(async (tx) => {
    // Dwa importy naraz nie widziałyby nawzajem swoich numerów i oba dodałyby tego samego klienta.
    // Blokada trwa do końca transakcji, drugi import czeka na pierwszy.
    await tx.execute(sql`select pg_advisory_xact_lock(${IMPORT_LOCK_ID})`);

    const keys = [...new Set(input.rows.map((row) => phoneKey(row.phone)))];
    const taken = new Set(
      keys.length === 0
        ? []
        : (await tx.select({ key: phoneKeySql }).from(lead).where(inArray(phoneKeySql, keys))).map(({ key }) => key),
    );
    const rows = input.rows.filter((row) => input.addAnyway.has(row.row) || !taken.has(phoneKey(row.phone)));
    const result: ImportResult = {
      imported: rows.length,
      skippedDuplicates: input.skippedFileDuplicates + input.rows.length - rows.length,
      skippedInvalid: input.skippedInvalid,
    };

    const [record] = await tx
      .insert(leadImport)
      .values({
        actorId: currentUser.id,
        fileName: input.fileName,
        rowCount: input.rowCount,
        importedCount: result.imported,
        skippedDuplicates: result.skippedDuplicates,
        skippedInvalid: result.skippedInvalid,
      })
      .returning({ id: leadImport.id });
    if (rows.length === 0) return result;

    // Id nadajemy sami, żeby wpisy historii połączyć z wierszami bez polegania na kolejności z RETURNING.
    const created = rows.map((row) => ({ id: randomUUID(), row }));
    await tx.insert(lead).values(
      created.map(({ id, row }) => ({
        id,
        name: row.name,
        phone: row.phone,
        email: row.email || null,
        city: row.city || null,
        interest: row.interest || null,
        status: row.status,
        source: "import" as const,
        ownerId: assignee?.id ?? null,
        importId: record.id,
      })),
    );

    // Trzy osobne inserty: clock_timestamp() rośnie z każdym, więc w historii każdego leada
    // „utworzony” jest przed „przypisany”, a ten przed notatką (jak przy ręcznym dodaniu).
    const actorId = currentUser.id;
    await tx.insert(leadActivity).values(
      created.map(({ id }) => ({
        leadId: id,
        actorId,
        type: "created" as const,
        data: { source: "import" as const, consent: false, fileName: input.fileName },
      })),
    );
    if (assignee) {
      await tx
        .insert(leadActivity)
        .values(created.map(({ id }) => ({ leadId: id, actorId, type: "owner_changed" as const, data: { ownerName: assignee.name } })));
      // Jedno zbiorcze powiadomienie na cały import, a nie po jednym na wiersz.
      await notifyUser(tx, {
        userId: assignee.id,
        type: "assigned",
        data: { count: created.length, actorName: currentUser.name, fileName: input.fileName },
      });
    }
    const notes = created.flatMap(({ id, row }) => (row.note ? [{ leadId: id, actorId, type: "note" as const, body: row.note }] : []));
    if (notes.length > 0) await tx.insert(leadActivity).values(notes);

    return result;
  });
}
