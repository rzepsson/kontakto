import { describe, expect, it } from "vitest";
import type { PipelineCard, PipelineColumn } from "@/lib/dal/leads";
import { moveCard } from "./board-state";

const now = new Date("2026-11-30T11:00:00Z");
const day = (offset: number) => new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);

function card(id: string, status: PipelineCard["status"], extra: Partial<PipelineCard> = {}): PipelineCard {
  return {
    id,
    name: id,
    city: null,
    interest: null,
    status,
    nextContactAt: null,
    offerValue: null,
    owner: null,
    createdAt: day(-10),
    closedAt: null,
    ...extra,
  };
}

const ids = (column: PipelineColumn) => column.cards.map((item) => item.id);

describe("moveCard", () => {
  const columns: PipelineColumn[] = [
    {
      status: "contact",
      count: 3,
      total: 0,
      cards: [
        card("jutro", "contact", { nextContactAt: day(1) }),
        card("za-tydzien", "contact", { nextContactAt: day(7) }),
        card("bez-terminu", "contact"),
      ],
    },
    {
      status: "offer",
      count: 2,
      total: 50_000,
      cards: [
        card("oferta-a", "offer", { nextContactAt: day(2), offerValue: 30_000 }),
        card("oferta-b", "offer", { nextContactAt: day(5), offerValue: 20_000 }),
      ],
    },
    { status: "won", count: 1, total: 10_000, cards: [card("umowa", "won", { offerValue: 10_000, closedAt: day(-3) })] },
  ];

  it("wstawia kartę tam, gdzie postawi ją serwer: według terminu kontaktu", () => {
    const [contact, offer] = moveCard(columns, "oferta-b", "contact", now);
    expect(ids(contact)).toEqual(["jutro", "oferta-b", "za-tydzien", "bez-terminu"]);
    expect(offer).toMatchObject({ count: 1, total: 30_000 });
  });

  it("tam i z powrotem: karta wraca dokładnie na swoje miejsce", () => {
    const there = moveCard(columns, "za-tydzien", "offer", now);
    const back = moveCard(there, "za-tydzien", "contact", now);
    expect(ids(back[0])).toEqual(ids(columns[0]));
  });

  it("do zamkniętej kolumny trafia na górę, jako najświeżej zamknięta, i przelicza sumy", () => {
    const [, offer, won] = moveCard(columns, "oferta-a", "won", now);
    expect(ids(won)).toEqual(["oferta-a", "umowa"]);
    expect(won).toMatchObject({ count: 2, total: 40_000 });
    expect(won.cards[0]).toMatchObject({ status: "won", closedAt: now });
    expect(offer).toMatchObject({ count: 1, total: 20_000 });
  });

  it("z zamkniętej kolumny wraca jako otwarta, bez daty zamknięcia", () => {
    const [contact] = moveCard(columns, "umowa", "contact", now);
    expect(contact.cards.at(-1)).toMatchObject({ id: "umowa", status: "contact", closedAt: null });
  });

  it("nie pokazuje karty, która wypadłaby za limitem widocznych kart", () => {
    const limited = [{ ...columns[0], count: 80 }, columns[1], columns[2]];
    const [contact] = moveCard(limited, "umowa", "contact", now);
    expect(ids(contact)).toEqual(ids(columns[0]));
    expect(contact.count).toBe(81);
  });

  it("przeniesienie do ukrytej kolumny („Utracony”) tylko zabiera kartę", () => {
    const [, offer, won] = moveCard(columns, "oferta-b", "lost", now);
    expect(ids(offer)).toEqual(["oferta-a"]);
    expect(won).toBe(columns[2]);
  });

  it("nic nie zmienia dla nieznanej karty albo tego samego statusu", () => {
    expect(moveCard(columns, "x", "won", now)).toBe(columns);
    expect(moveCard(columns, "oferta-a", "offer", now)).toBe(columns);
  });
});
