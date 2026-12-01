import { describe, expect, it } from "vitest";
import { normalizeSearchQuery, SEARCH_MAX_LENGTH, searchDigits } from "./search";

describe("normalizeSearchQuery", () => {
  it("obcina spacje na brzegach i skleja wielokrotne w środku", () => {
    expect(normalizeSearchQuery("  Jan   Testowy ")).toBe("Jan Testowy");
    expect(normalizeSearchQuery("Jan\tTestowy\n")).toBe("Jan Testowy");
  });

  it("z samych spacji robi pustą frazę", () => {
    expect(normalizeSearchQuery("   ")).toBe("");
  });

  it("przycina zbyt długą frazę i nie zostawia spacji na końcu", () => {
    const long = `${"a".repeat(SEARCH_MAX_LENGTH - 1)} bbb`;
    expect(normalizeSearchQuery(long)).toBe("a".repeat(SEARCH_MAX_LENGTH - 1));
    expect(normalizeSearchQuery("x".repeat(500))).toHaveLength(SEARCH_MAX_LENGTH);
  });

  it("nie rusza polskich znaków ani wielkości liter (to robi baza)", () => {
    expect(normalizeSearchQuery("Oleśnica")).toBe("Oleśnica");
  });
});

describe("searchDigits", () => {
  it("numer ze spacjami, myślnikami i nawiasami to same cyfry", () => {
    expect(searchDigits("500 000 002")).toBe("500000002");
    expect(searchDigits("500-000-002")).toBe("500000002");
    expect(searchDigits("(500) 000 002")).toBe("500000002");
  });

  it("numer z kierunkowym przycina do ostatnich 9 cyfr", () => {
    expect(searchDigits("+48 500 000 002")).toBe("500000002");
    expect(searchDigits("0048500000002")).toBe("500000002");
  });

  it("kawałek numeru też się liczy, od 3 cyfr", () => {
    expect(searchDigits("000 00")).toBe("00000");
    expect(searchDigits("500")).toBe("500");
  });

  it("za mało cyfr albo same litery to nie numer", () => {
    expect(searchDigits("Jan 2")).toBeNull();
    expect(searchDigits("Testowy")).toBeNull();
    expect(searchDigits("50")).toBeNull();
  });
});
