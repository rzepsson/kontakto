import "server-only";

import { and, asc, eq, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db } from "../db";
import { lead, user } from "../db/schema";
import { CLOSED_STATUSES, type LeadSource, type LeadStatus } from "../leads";
import { getCurrentUser, type CurrentUser } from "./user";

/** Szybkie widoki z paska nad tabelą i z sidebara. */
export type LeadView = "all" | "today" | "overdue" | "unassigned";

export type LeadListItem = {
  id: string;
  name: string;
  phone: string;
  city: string | null;
  interest: string | null;
  status: LeadStatus;
  source: LeadSource;
  nextContactAt: Date | null;
  owner: { name: string } | null;
};

export type LeadCounts = Record<LeadView, number>;

export const LEADS_PAGE_SIZE = 50;

const owner = alias(user, "owner");

/**
 * Jedna strona leadów widocznych dla zalogowanego użytkownika, przefiltrowanych widokiem i wyszukiwarką.
 * `hasMore` mówi, czy jest następna strona. Pobieramy o jeden wiersz więcej, zamiast liczyć wszystkie wyniki.
 */
export async function getLeads({
  view,
  query,
  page = 1,
}: {
  view: LeadView;
  query?: string;
  page?: number;
}): Promise<{ items: LeadListItem[]; hasMore: boolean }> {
  const currentUser = await getCurrentUser();

  const rows = await db
    .select({
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      city: lead.city,
      interest: lead.interest,
      status: lead.status,
      source: lead.source,
      nextContactAt: lead.nextContactAt,
      ownerName: owner.name,
    })
    .from(lead)
    .leftJoin(owner, eq(owner.id, lead.ownerId))
    .where(and(visibleTo(currentUser), viewFilter(view), searchFilter(query)))
    // Najpierw to, co trzeba zrobić najwcześniej, a leady bez terminu (w tym zamknięte) na końcu.
    // Kolejność musi zgadzać się co do joty z indeksami lead_queue_idx i lead_owner_queue_idx
    // (łącznie z NULLS LAST przy created_at), inaczej Postgres posortuje całą tabelę sam.
    // `id` na końcu daje stabilną kolejność między stronami, gdy reszta jest równa.
    .orderBy(sql`${lead.nextContactAt} asc nulls last`, sql`${lead.createdAt} desc nulls last`, asc(lead.id))
    .limit(LEADS_PAGE_SIZE + 1)
    .offset((page - 1) * LEADS_PAGE_SIZE);

  return {
    items: rows
      .slice(0, LEADS_PAGE_SIZE)
      .map(({ ownerName, ...row }) => ({ ...row, owner: ownerName ? { name: ownerName } : null })),
    hasMore: rows.length > LEADS_PAGE_SIZE,
  };
}

/** Liczniki do widoków. Jedno zapytanie zamiast czterech; `cache`, bo pytają o nie i sidebar, i lista. */
export const getLeadCounts = cache(async (): Promise<LeadCounts> => {
  const currentUser = await getCurrentUser();

  const [counts] = await db
    .select({
      all: sql<number>`count(*)`.mapWith(Number),
      today: countWhere(viewFilter("today")),
      overdue: countWhere(viewFilter("overdue")),
      unassigned: countWhere(viewFilter("unassigned")),
    })
    .from(lead)
    .where(visibleTo(currentUser));

  return counts;
});

// Szef widzi wszystkie leady, handlowiec tylko swoje (także nie widzi puli nieprzypisanych).
function visibleTo(currentUser: CurrentUser): SQL | undefined {
  return currentUser.role === "manager" ? undefined : eq(lead.ownerId, currentUser.id);
}

// Granice „dziś” liczymy w bazie, w polskiej strefie czasowej (tak samo jak lib/dates.ts po stronie aplikacji).
const startOfToday = sql`(date_trunc('day', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw')`;
const startOfTomorrow = sql`(${startOfToday} + interval '1 day')`;
const isOpen = notInArray(lead.status, [...CLOSED_STATUSES]);

function viewFilter(view: LeadView): SQL | undefined {
  switch (view) {
    case "today":
      return and(isOpen, sql`${lead.nextContactAt} >= ${startOfToday}`, sql`${lead.nextContactAt} < ${startOfTomorrow}`);
    case "overdue":
      return and(isOpen, sql`${lead.nextContactAt} < ${startOfToday}`);
    case "unassigned":
      return isNull(lead.ownerId);
    case "all":
      return undefined;
  }
}

// Szuka po nazwisku, miejscowości i telefonie, każde pole po swoim indeksie (migracje 0002 i 0003).
// - f_unaccent po obu stronach: „olesnica” znajdzie „Oleśnica”,
// - telefon porównujemy po samych cyfrach: „500000002” znajdzie „500 000 002”.
// Telefonu szukamy dopiero od 3 cyfr, inaczej „Jan 2” pasowałoby do niemal każdego numeru.
function searchFilter(query: string | undefined): SQL | undefined {
  const text = query?.trim().slice(0, 100);
  if (!text) return undefined;

  const pattern = `%${escapeLike(text)}%`;
  const digits = text.replace(/\D/g, "");
  return or(
    sql`f_unaccent(${lead.name}) ilike f_unaccent(${pattern})`,
    sql`f_unaccent(${lead.city}) ilike f_unaccent(${pattern})`,
    digits.length >= 3 ? sql`${lead.phoneDigits} like ${`%${digits}%`}` : undefined,
  );
}

function countWhere(condition: SQL | undefined) {
  return sql<number>`count(*) filter (where ${condition})`.mapWith(Number);
}

/** `%` i `_` w wyszukiwanym tekście mają być zwykłymi znakami, a nie wzorcem LIKE. */
function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}
