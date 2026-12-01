import { describe, expect, it } from "vitest";
import { emptyListState, pageFromParam, viewFromParam, viewHref } from "./views";

describe("parametry adresu listy leadów", () => {
  it("nieznany widok to „Wszystkie”", () => {
    expect(viewFromParam("zalegle")).toBe("overdue");
    expect(viewFromParam("cokolwiek")).toBe("all");
    expect(viewFromParam(undefined)).toBe("all");
  });

  it("strona musi być dodatnią liczbą całkowitą", () => {
    expect(pageFromParam("3")).toBe(3);
    expect(pageFromParam(undefined)).toBe(1);
    expect(pageFromParam("0")).toBe(1);
    expect(pageFromParam("-2")).toBe(1);
    expect(pageFromParam("2.5")).toBe(1);
    expect(pageFromParam("abc")).toBe(1);
    expect(pageFromParam(["2", "3"])).toBe(1);
  });

  it("link zachowuje frazę, a strona 1 nie trafia do adresu", () => {
    expect(viewHref(null)).toBe("/leady");
    expect(viewHref("dzis", "Oleśnica", 2)).toBe("/leady?widok=dzis&q=Ole%C5%9Bnica&strona=2");
    expect(viewHref(null, undefined, 1)).toBe("/leady");
  });
});

describe("emptyListState", () => {
  const base = { view: "all" as const, query: "", page: 1, isManager: true };

  it("po wyszukiwaniu pozwala wyczyścić frazę, zostając w tym samym widoku", () => {
    expect(emptyListState({ ...base, view: "overdue", query: "Kowalski" })).toMatchObject({
      kind: "search",
      title: "Nic nie pasuje do „Kowalski”",
      action: { label: "Wyczyść wyszukiwanie", href: "/leady?widok=zalegle" },
    });
  });

  it("przycina bardzo długą frazę w tytule", () => {
    expect(emptyListState({ ...base, query: "x".repeat(100) }).title).toBe(`Nic nie pasuje do „${"x".repeat(40)}…”`);
  });

  it("pusta dalsza strona prowadzi na pierwszą, z zachowaniem widoku i frazy", () => {
    expect(emptyListState({ ...base, view: "today", query: "Jan", page: 3 }).action).toEqual({
      label: "Wróć na pierwszą stronę",
      href: "/leady?widok=dzis&q=Jan",
    });
  });

  it("pusty widok ma własny komunikat i link do wszystkich leadów", () => {
    expect(emptyListState({ ...base, view: "overdue" })).toMatchObject({ title: "Wszystko na bieżąco", action: { href: "/leady" } });
    expect(emptyListState({ ...base, view: "unassigned" }).title).toBe("Każdy lead ma opiekuna");
  });

  it("zupełnie pusta lista mówi szefowi i handlowcowi co innego, bez linku donikąd", () => {
    expect(emptyListState(base).title).toBe("Nie ma jeszcze leadów");
    expect(emptyListState(base)).not.toHaveProperty("action");
    expect(emptyListState({ ...base, isManager: false }).title).toBe("Nie masz jeszcze leadów");
  });
});
