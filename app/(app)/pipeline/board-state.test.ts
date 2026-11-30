import { describe, expect, it } from "vitest";
import type { PipelineCard, PipelineColumn } from "@/lib/dal/leads";
import { moveCard } from "./board-state";

const now = new Date("2026-11-30T11:00:00Z");

function card(id: string, status: PipelineCard["status"], offerValue: number | null = null): PipelineCard {
  return { id, name: id, city: null, interest: null, status, nextContactAt: null, offerValue, owner: null, closedAt: null };
}

const columns: PipelineColumn[] = [
  { status: "offer", count: 2, total: 50_000, cards: [card("a", "offer", 30_000), card("b", "offer", 20_000)] },
  { status: "won", count: 1, total: 10_000, cards: [card("c", "won", 10_000)] },
];

describe("moveCard", () => {
  it("przenosi kartę na górę nowej kolumny i przelicza liczniki oraz sumy", () => {
    const [offer, won] = moveCard(columns, "a", "won", now);
    expect(offer).toMatchObject({ count: 1, total: 20_000 });
    expect(offer.cards.map((item) => item.id)).toEqual(["b"]);
    expect(won).toMatchObject({ count: 2, total: 40_000 });
    expect(won.cards[0]).toMatchObject({ id: "a", status: "won", closedAt: now });
  });

  it("przeniesienie do ukrytej kolumny (np. „Utracony”) tylko zabiera kartę", () => {
    const [offer, won] = moveCard(columns, "b", "lost", now);
    expect(offer.cards.map((item) => item.id)).toEqual(["a"]);
    expect(won).toBe(columns[1]);
  });

  it("nic nie zmienia dla nieznanej karty albo tego samego statusu", () => {
    expect(moveCard(columns, "x", "won", now)).toBe(columns);
    expect(moveCard(columns, "a", "offer", now)).toBe(columns);
  });
});
