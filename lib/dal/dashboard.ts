import "server-only";

import { and, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";
import { db } from "../db";
import { lead, leadActivity, user } from "../db/schema";
import type { PeriodRange } from "../dashboard";
import { LEAD_SOURCES, type LeadSource } from "../leads";
import { getAssignableUsers } from "./lead";
import { startOfToday, startOfTomorrow, visibleTo } from "./leads";
import { getCurrentUser } from "./user";

// Liczby do dashboardu. Szef widzi cały zespół, handlowiec tylko swoje leady (ten sam warunek co lista).
// Wszystko liczy baza: trzy zapytania z agregatami zamiast ściągania leadów do aplikacji.
// Indeksy pod te zapytania (lead_created_idx, lead_open_idx, lead_activity_status_idx) sprawdzaliśmy
// EXPLAIN ANALYZE na 200 tys. leadów: każde trwa do ok. 40 ms.

/** Lejek: ile leadów przyszło w okresie i ile w tym okresie doszło do kolejnych etapów. */
export type FunnelCounts = { created: number; contact: number; offer: number; won: number };

export type TeamMember = {
  id: string;
  name: string;
  /** Otwarte leady (bez umów i utraconych). */
  open: number;
  today: number;
  overdue: number;
  offers: number;
  offersTotal: number;
  /** Umowy w wybranym okresie. */
  won: number;
};

export type DashboardData = {
  funnel: FunnelCounts;
  /** Ten sam lejek z poprzedniego okresu, do porównania nowych leadów i konwersji. */
  previousFunnel: Pick<FunnelCounts, "created" | "won">;
  sources: Record<LeadSource, number>;
  /** Otwarte oferty teraz. `priced` to te z wpisaną kwotą, z nich liczymy średnią. */
  offers: { count: number; total: number; priced: number };
  /** Zaległe kontakty teraz, z podziałem na opiekunów (`null` = nieprzypisane). Rozbicie tylko dla szefa. */
  overdue: { total: number; byOwner: { name: string | null; count: number }[] };
  /** Tabela zespołu, tylko dla szefa. */
  team: TeamMember[] | null;
};

/** Wszystkie liczby dashboardu dla zalogowanego użytkownika i podanego okresu. */
export async function getDashboard(range: PeriodRange): Promise<DashboardData> {
  const currentUser = await getCurrentUser();
  const isManager = currentUser.role === "manager";
  const visible = visibleTo(currentUser);

  const [openRows, createdRows, movedRows, reps] = await Promise.all([
    getOpenLeadStats(visible),
    getCreatedLeadStats(visible, range),
    getStatusMoveStats(visible, range),
    isManager ? getAssignableUsers() : null,
  ]);

  const sum = <T>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);

  const sources = Object.fromEntries(LEAD_SOURCES.map((source) => [source, 0])) as Record<LeadSource, number>;
  for (const row of createdRows) sources[row.source] = row.current;

  const openByOwner = new Map(openRows.map((row) => [row.ownerId, row]));
  const movedByOwner = new Map(movedRows.map((row) => [row.ownerId, row]));

  return {
    funnel: {
      created: sum(createdRows, (row) => row.current),
      contact: sum(movedRows, (row) => row.contact),
      offer: sum(movedRows, (row) => row.offer),
      won: sum(movedRows, (row) => row.won),
    },
    previousFunnel: {
      created: sum(createdRows, (row) => row.previous),
      won: sum(movedRows, (row) => row.previousWon),
    },
    sources,
    offers: {
      count: sum(openRows, (row) => row.offers),
      total: sum(openRows, (row) => row.offersTotal),
      priced: sum(openRows, (row) => row.offersPriced),
    },
    overdue: {
      total: sum(openRows, (row) => row.overdue),
      byOwner: isManager
        ? openRows
            .filter((row) => row.overdue > 0)
            .map((row) => ({ name: row.ownerName, count: row.overdue }))
            // Najwięcej zaległości pierwsze; nieprzypisane na końcu, bo to nie czyjaś „wina”.
            .sort(
              (a, b) =>
                Number(a.name === null) - Number(b.name === null) ||
                b.count - a.count ||
                (a.name ?? "").localeCompare(b.name ?? "", "pl"),
            )
        : [],
    },
    team:
      reps?.map(({ id, name }) => {
        const open = openByOwner.get(id);
        return {
          id,
          name,
          open: open?.open ?? 0,
          today: open?.today ?? 0,
          overdue: open?.overdue ?? 0,
          offers: open?.offers ?? 0,
          offersTotal: open?.offersTotal ?? 0,
          won: movedByOwner.get(id)?.won ?? 0,
        };
      }) ?? null,
  };
}

const count = (condition?: SQL) =>
  (condition ? sql<number>`count(*) filter (where ${condition})` : sql<number>`count(*)`).mapWith(Number);

// Warunek zapisany dosłownie, a nie przez notInArray: Postgres użyje indeksu częściowego lead_open_idx
// tylko wtedy, gdy już przy planowaniu widzi, że zapytanie mieści się w jego WHERE. Wartości przekazane
// jako parametry tego nie gwarantują.
const isOpenLiteral = sql`${lead.status} not in ('won', 'lost')`;
const isOffer = sql`${lead.status} = 'offer'`;

/** Otwarte leady teraz, według opiekuna: ile ich jest, ile na dziś, ile zaległych i jakie oferty. */
function getOpenLeadStats(visible: SQL | undefined) {
  return db
    .select({
      ownerId: lead.ownerId,
      ownerName: user.name,
      open: count(),
      // Te same granice co w widokach „Do kontaktu dziś” i „Zaległe”, żeby liczby zgadzały się z sidebarem.
      today: count(sql`${lead.nextContactAt} >= ${startOfToday} and ${lead.nextContactAt} < ${startOfTomorrow}`),
      overdue: count(sql`${lead.nextContactAt} < ${startOfToday}`),
      offers: count(isOffer),
      offersTotal: sql<number>`coalesce(sum(${lead.offerValue}) filter (where ${isOffer}), 0)`.mapWith(Number),
      offersPriced: sql<number>`count(${lead.offerValue}) filter (where ${isOffer})`.mapWith(Number),
    })
    .from(lead)
    .leftJoin(user, eq(user.id, lead.ownerId))
    .where(and(isOpenLiteral, visible))
    .groupBy(lead.ownerId, user.name);
}

/** Leady dodane w bieżącym i poprzednim okresie, według źródła. */
function getCreatedLeadStats(visible: SQL | undefined, range: PeriodRange) {
  return db
    .select({
      source: lead.source,
      current: count(gte(lead.createdAt, range.from)),
      previous: count(lt(lead.createdAt, range.previousTo)),
    })
    .from(lead)
    // Jeden przedział od początku poprzedniego okresu do teraz, a podział robią filtry wyżej.
    .where(and(gte(lead.createdAt, range.previousFrom), lt(lead.createdAt, range.to), visible))
    .groupBy(lead.source);
}

/**
 * Zmiany statusu w bieżącym i poprzednim okresie, według obecnego opiekuna leada.
 * Lead liczymy na etapie, do którego doszedł w okresie, i na wszystkich wcześniejszych: kto w tym tygodniu
 * podpisał umowę, ten przeszedł też przez ofertę i kontakt, nawet jeśli te kroki były wcześniej.
 * Dzięki temu lejek nigdy się nie „rozszerza” w dół. Przejście do „Utracony” się nie liczy.
 */
function getStatusMoveStats(visible: SQL | undefined, range: PeriodRange) {
  const stage = sql`case ${leadActivity.data}->>'to' when 'contact' then 1 when 'offer' then 2 when 'won' then 3 else 0 end`;

  // Najpierw jeden wiersz na lead (najdalszy etap w okresie), dopiero potem łączenie z leadem i sumy.
  const moves = db
    .select({
      leadId: leadActivity.leadId,
      reached: sql<number>`max(${stage}) filter (where ${gte(leadActivity.createdAt, range.from)})`.as("reached"),
      previousWon: sql<boolean>`bool_or(${leadActivity.data}->>'to' = 'won') filter (where ${lt(leadActivity.createdAt, range.previousTo)})`.as(
        "previous_won",
      ),
    })
    .from(leadActivity)
    .where(
      and(
        // Dosłownie, z tego samego powodu co isOpenLiteral: pod indeks częściowy lead_activity_status_idx.
        sql`${leadActivity.type} = 'status_changed'`,
        gte(leadActivity.createdAt, range.previousFrom),
        lt(leadActivity.createdAt, range.to),
        // Handlowcowi od razu zawężamy historię do jego leadów, zanim ją zwiniemy. Bez tego płaciłby
        // za ruch całego zespołu: przy 50 handlowcach i 200 tys. leadów 15 ms zamiast 5 ms.
        // Szefowi ten warunek by nie pomógł, a łączenie z leadem przed zwinięciem spowalniało go o ok. 30%.
        visible ? inArray(leadActivity.leadId, db.select({ id: lead.id }).from(lead).where(visible)) : undefined,
      ),
    )
    .groupBy(leadActivity.leadId)
    .as("moves");

  return db
    .select({
      ownerId: lead.ownerId,
      contact: count(sql`${moves.reached} >= 1`),
      offer: count(sql`${moves.reached} >= 2`),
      won: count(sql`${moves.reached} >= 3`),
      previousWon: count(sql`${moves.previousWon}`),
    })
    .from(moves)
    .innerJoin(lead, eq(lead.id, moves.leadId))
    .where(visible)
    .groupBy(lead.ownerId);
}
