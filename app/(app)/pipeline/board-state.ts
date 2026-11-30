import type { PipelineCard, PipelineColumn } from "@/lib/dal/leads";
import { isClosed, type LeadStatus } from "@/lib/leads";

/**
 * Stan tablicy po przeniesieniu karty, liczony od razu w przeglądarce, zanim odpowie serwer.
 * Karta trafia od razu na to miejsce, na którym postawi ją serwer, więc po odświeżeniu nic nie skacze.
 * Przelicza też liczniki i sumy kolumn, żeby nagłówki nie czekały na odpowiedź.
 */
export function moveCard(columns: PipelineColumn[], cardId: string, to: LeadStatus, now: Date): PipelineColumn[] {
  const card = findCard(columns, cardId);
  if (!card || card.status === to) return columns;

  const value = card.offerValue ?? 0;
  const moved: PipelineCard = { ...card, status: to, closedAt: isClosed(to) ? now : null };

  return columns.map((column) => {
    if (column.status === card.status) {
      return {
        ...column,
        count: column.count - 1,
        total: column.total - value,
        cards: column.cards.filter((item) => item.id !== card.id),
      };
    }
    if (column.status === to) {
      return { ...column, count: column.count + 1, total: column.total + value, cards: insertSorted(column, moved) };
    }
    return column;
  });
}

export function findCard(columns: PipelineColumn[], cardId: string): PipelineCard | undefined {
  for (const column of columns) {
    const card = column.cards.find((item) => item.id === cardId);
    if (card) return card;
  }
}

/**
 * Kolejność kart w kolumnie, taka sama jak w zapytaniu getPipelineCards (lib/dal/leads.ts):
 * - otwarte: najbliższy termin kontaktu, bez terminu na końcu, potem najnowsze, na końcu id,
 * - zamknięte: najświeżej zamknięte na górze, potem id.
 * Id porównujemy jako tekst. Dla UUID to ta sama kolejność co w Postgresie.
 */
export function compareCards(a: PipelineCard, b: PipelineCard): number {
  if (isClosed(a.status)) {
    return compareDesc(a.closedAt, b.closedAt) || compareText(a.id, b.id);
  }
  return compareAsc(a.nextContactAt, b.nextContactAt) || compareDesc(a.createdAt, b.createdAt) || compareText(a.id, b.id);
}

function insertSorted(column: PipelineColumn, card: PipelineCard): PipelineCard[] {
  const index = column.cards.findIndex((item) => compareCards(card, item) < 0);
  // Za ostatnią pokazaną kartą, a w kolumnie są jeszcze ukryte (limit 50)? Serwer też jej nie pokaże.
  if (index === -1 && column.count > column.cards.length) return column.cards;
  const at = index === -1 ? column.cards.length : index;
  return [...column.cards.slice(0, at), card, ...column.cards.slice(at)];
}

// Rosnąco, puste daty na końcu (NULLS LAST).
function compareAsc(a: Date | null, b: Date | null) {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  return a.getTime() - b.getTime();
}

// Malejąco, puste daty na końcu (NULLS LAST).
function compareDesc(a: Date | null, b: Date | null) {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  return b.getTime() - a.getTime();
}

function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
