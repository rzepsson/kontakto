import { describe, expect, it } from "vitest";
import { pageFromParam, viewFromParam, viewHref } from "./views";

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
