import "server-only";

import { and, asc, eq, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db } from "../db";
import { lead, leadActivity, user } from "../db/schema";
import { CLOSED_STATUSES, type LeadSource, type LeadStatus } from "../leads";
import { normalizeSearchQuery, PALETTE_RESULT_LIMIT, searchDigits } from "../search";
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
    .orderBy(...queueOrder())
    .limit(LEADS_PAGE_SIZE + 1)
    .offset((page - 1) * LEADS_PAGE_SIZE);

  return {
    items: rows
      .slice(0, LEADS_PAGE_SIZE)
      .map(({ ownerName, ...row }) => ({ ...row, owner: ownerName ? { name: ownerName } : null })),
    hasMore: rows.length > LEADS_PAGE_SIZE,
  };
}

/** Lead w oknie „Szukaj”: tylko to, co widać w wierszu wyniku. */
export type LeadSearchHit = Pick<LeadListItem, "id" | "name" | "phone" | "city" | "status">;

/**
 * Pierwsze leady pasujące do frazy, dla okna „Szukaj” (Ctrl+K). Te same uprawnienia, filtr i kolejność
 * co lista, żeby „Pokaż wszystkie wyniki” otwierało /leady?q=… z tymi samymi leadami na górze.
 * `hasMore` mówi, czy na liście jest ich więcej niż w oknie.
 */
export async function searchLeads(query: string): Promise<{ items: LeadSearchHit[]; hasMore: boolean }> {
  const currentUser = await getCurrentUser();
  const filter = searchFilter(query);
  // Bez frazy lista pokazałaby wszystko, a okno ma wtedy pokazać same skróty do ekranów.
  if (!filter) return { items: [], hasMore: false };

  const rows = await db
    .select({ id: lead.id, name: lead.name, phone: lead.phone, city: lead.city, status: lead.status })
    .from(lead)
    .where(and(visibleTo(currentUser), filter))
    .orderBy(...queueOrder())
    .limit(PALETTE_RESULT_LIMIT + 1);

  return { items: rows.slice(0, PALETTE_RESULT_LIMIT), hasMore: rows.length > PALETTE_RESULT_LIMIT };
}

// Najpierw to, co trzeba zrobić najwcześniej, a leady bez terminu (w tym zamknięte) na końcu.
// Kolejność musi zgadzać się co do joty z indeksami lead_queue_idx i lead_owner_queue_idx
// (łącznie z NULLS LAST przy created_at), inaczej Postgres posortuje całą tabelę sam.
// `id` na końcu daje stabilną kolejność między stronami, gdy reszta jest równa.
function queueOrder() {
  return [sql`${lead.nextContactAt} asc nulls last`, sql`${lead.createdAt} desc nulls last`, asc(lead.id)] as const;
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

/** Ile leadów czeka jeszcze w statusie „Nowy”. Kafelek na ekranie „Mój dzień” (Figma: M01). */
export async function getNewLeadCount(): Promise<number> {
  const currentUser = await getCurrentUser();
  const [row] = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(lead)
    // `isOpen` jest tu nadmiarowy logicznie, ale pozwala policzyć wszystko z częściowego indeksu lead_open_idx.
    .where(and(visibleTo(currentUser), isOpen, eq(lead.status, "new")));
  return row.count;
}

// --- Pipeline ---

/** Ile kart pokazujemy w jednej kolumnie. Licznik i suma w nagłówku kolumny i tak liczą wszystkie. */
export const PIPELINE_COLUMN_LIMIT = 50;

export type PipelineFilters = {
  /** Id handlowca, "unassigned" dla nieprzypisanych albo brak = wszyscy. Działa tylko dla szefa. */
  owner?: string;
  /** Początek pola „Zainteresowanie”, np. „Fotowoltaika” obejmie też „Fotowoltaika 8 kWp”. */
  interest?: string;
  showLost?: boolean;
};

export type PipelineCard = {
  id: string;
  name: string;
  city: string | null;
  interest: string | null;
  status: LeadStatus;
  nextContactAt: Date | null;
  offerValue: number | null;
  owner: { name: string } | null;
  /** Potrzebne tablicy do ustawienia przeniesionej karty na właściwym miejscu (patrz kolejność niżej). */
  createdAt: Date;
  /** Kiedy lead trafił do „Umowa” albo „Utracony” (z historii zmian). Dla otwartych null. */
  closedAt: Date | null;
};

export type PipelineColumn = { status: LeadStatus; count: number; total: number; cards: PipelineCard[] };

/** Kolumny tablicy: po jednej na status, z licznikiem, sumą ofert i pierwszymi kartami. */
export async function getPipeline(filters: PipelineFilters): Promise<PipelineColumn[]> {
  const currentUser = await getCurrentUser();
  const statuses: LeadStatus[] = ["new", "contact", "offer", "won", ...(filters.showLost ? (["lost"] as const) : [])];
  const where = and(visibleTo(currentUser), pipelineFilter(currentUser, filters));

  const totals = await db
    .select({
      status: lead.status,
      count: sql<number>`count(*)`.mapWith(Number),
      total: sql<number>`coalesce(sum(${lead.offerValue}), 0)`.mapWith(Number),
    })
    .from(lead)
    .where(where)
    .groupBy(lead.status);

  // Osobne, małe zapytanie na kolumnę zamiast jednego wielkiego: każde ma swój LIMIT,
  // więc kolumna z tysiącem nowych leadów nie spowalnia pozostałych.
  const cards = await Promise.all(statuses.map((status) => getPipelineCards(and(where, eq(lead.status, status))!, status)));

  return statuses.map((status, index) => {
    const summary = totals.find((row) => row.status === status);
    return { status, count: summary?.count ?? 0, total: summary?.total ?? 0, cards: cards[index] };
  });
}

async function getPipelineCards(where: SQL, status: LeadStatus): Promise<PipelineCard[]> {
  const closed = (CLOSED_STATUSES as readonly LeadStatus[]).includes(status);
  // Data zamknięcia to ostatnia zmiana statusu na ten właśnie, zapisana w historii leada.
  const closedAt = sql<Date | null>`(
    select max(${leadActivity.createdAt}) from ${leadActivity}
    where ${leadActivity.leadId} = ${lead.id}
      and ${leadActivity.type} = 'status_changed'
      and ${leadActivity.data}->>'to' = ${status}
  )`.mapWith((value) => (value ? new Date(value) : null));

  const rows = await db
    .select({
      id: lead.id,
      name: lead.name,
      city: lead.city,
      interest: lead.interest,
      status: lead.status,
      nextContactAt: lead.nextContactAt,
      offerValue: lead.offerValue,
      ownerName: owner.name,
      createdAt: lead.createdAt,
      closedAt: closed ? closedAt : sql<null>`null`,
    })
    .from(lead)
    .leftJoin(owner, eq(owner.id, lead.ownerId))
    .where(where)
    // Otwarte: najpilniejsze na górze, jak na liście. Zamknięte: najświeżej zamknięte na górze.
    // Tę samą kolejność odtwarza w przeglądarce compareCards (app/(app)/pipeline/board-state.ts),
    // żeby przeniesiona karta od razu trafiła na swoje miejsce. Zmieniając jedno, zmień drugie.
    .orderBy(
      ...(closed
        ? [sql`${closedAt} desc nulls last`, asc(lead.id)]
        : [sql`${lead.nextContactAt} asc nulls last`, sql`${lead.createdAt} desc nulls last`, asc(lead.id)]),
    )
    .limit(PIPELINE_COLUMN_LIMIT);

  return rows.map(({ ownerName, ...row }) => ({ ...row, owner: ownerName ? { name: ownerName } : null }));
}

function pipelineFilter(currentUser: CurrentUser, { owner: ownerFilter, interest }: PipelineFilters): SQL | undefined {
  return and(
    // Handlowiec i tak widzi tylko swoje leady, więc filtr po handlowcu ma sens tylko dla szefa.
    currentUser.role === "manager" && ownerFilter
      ? ownerFilter === "unassigned"
        ? isNull(lead.ownerId)
        : eq(lead.ownerId, ownerFilter)
      : undefined,
    interest ? sql`${lead.interest} ilike ${`${escapeLike(interest)}%`}` : undefined,
  );
}

/** Szef widzi wszystkie leady, handlowiec tylko swoje (także nie widzi puli nieprzypisanych). */
export function visibleTo(currentUser: CurrentUser): SQL | undefined {
  return currentUser.role === "manager" ? undefined : eq(lead.ownerId, currentUser.id);
}

// Granice „dziś” liczymy w bazie, w polskiej strefie czasowej (tak samo jak lib/dates.ts po stronie aplikacji).
export const startOfToday = sql`(date_trunc('day', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw')`;
export const startOfTomorrow = sql`(${startOfToday} + interval '1 day')`;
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
// - telefon porównujemy po samych cyfrach (searchDigits): „500000002” znajdzie „500 000 002”.
// Z tego filtra korzystają i lista (getLeads), i okno „Szukaj” (searchLeads), więc oba znajdują to samo.
function searchFilter(query: string | undefined): SQL | undefined {
  const text = normalizeSearchQuery(query ?? "");
  if (!text) return undefined;

  const pattern = `%${escapeLike(text)}%`;
  const digits = searchDigits(text);
  return or(
    sql`f_unaccent(${lead.name}) ilike f_unaccent(${pattern})`,
    sql`f_unaccent(${lead.city}) ilike f_unaccent(${pattern})`,
    digits ? sql`${lead.phoneDigits} like ${`%${digits}%`}` : undefined,
  );
}

function countWhere(condition: SQL | undefined) {
  return sql<number>`count(*) filter (where ${condition})`.mapWith(Number);
}

/** `%` i `_` w wyszukiwanym tekście mają być zwykłymi znakami, a nie wzorcem LIKE. */
function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}
