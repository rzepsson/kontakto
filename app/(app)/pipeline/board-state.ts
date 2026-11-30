import type { PipelineCard, PipelineColumn } from "@/lib/dal/leads";
import type { LeadStatus } from "@/lib/leads";

/**
 * Stan tablicy po przeniesieniu karty, liczony od razu w przeglądarce, zanim odpowie serwer.
 * Przelicza też liczniki i sumy kolumn, żeby nagłówki nie czekały na odświeżenie.
 */
export function moveCard(columns: PipelineColumn[], cardId: string, to: LeadStatus, now: Date): PipelineColumn[] {
  const card = findCard(columns, cardId);
  if (!card || card.status === to) return columns;

  const value = card.offerValue ?? 0;
  const moved: PipelineCard = { ...card, status: to, closedAt: to === "won" || to === "lost" ? now : null };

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
      return { ...column, count: column.count + 1, total: column.total + value, cards: [moved, ...column.cards] };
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
