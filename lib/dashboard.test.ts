import { describe, expect, it } from "vitest";
import {
  barRatio,
  conversionRate,
  describeConversionChange,
  describeCountChange,
  formatConversion,
  formatShare,
  periodRange,
  pluralPl,
  sourceShares,
} from "./dashboard";

// Poniedziałek 30 listopada 2026, 12:00 czasu polskiego (CET, UTC+1).
const now = new Date("2026-11-30T11:00:00Z");

describe("periodRange", () => {
  it("7 dni to dziś i 6 poprzednich dni od północy, porównane z tygodniem wcześniej do tej samej godziny", () => {
    expect(periodRange("7d", now)).toEqual({
      from: new Date("2026-11-23T23:00:00Z"),
      to: now,
      previousFrom: new Date("2026-11-16T23:00:00Z"),
      previousTo: new Date("2026-11-23T11:00:00Z"),
    });
  });

  it("30 dni przechodzi przez zmianę czasu z letniego na zimowy", () => {
    const range = periodRange("30d", now);
    expect(range.from).toEqual(new Date("2026-10-31T23:00:00Z"));
    // 1 października to jeszcze czas letni (UTC+2), więc północ wypada o 22:00 UTC.
    expect(range.previousFrom).toEqual(new Date("2026-10-01T22:00:00Z"));
  });

  it("kwartał od początku kwartału, poprzedni do tego samego dnia kwartału", () => {
    expect(periodRange("quarter", now)).toEqual({
      from: new Date("2026-09-30T22:00:00Z"),
      to: now,
      previousFrom: new Date("2026-06-30T22:00:00Z"),
      // 1.10 00:00 → 30.11 12:00 to 60 dni i 13 godzin (z godziną zmiany czasu).
      previousTo: new Date(new Date("2026-06-30T22:00:00Z").getTime() + (now.getTime() - Date.parse("2026-09-30T22:00:00Z"))),
    });
  });

  it("w styczniu poprzedni kwartał jest z poprzedniego roku", () => {
    const range = periodRange("quarter", new Date("2027-01-10T09:00:00Z"));
    expect(range.from).toEqual(new Date("2026-12-31T23:00:00Z"));
    expect(range.previousFrom).toEqual(new Date("2026-09-30T22:00:00Z"));
  });

  it("koniec poprzedniego kwartału nie wchodzi w bieżący, gdy bieżący jest dłuższy", () => {
    // 30 czerwca: II kwartał ma 91 dni, I tylko 90.
    const range = periodRange("quarter", new Date("2026-06-30T20:00:00Z"));
    expect(range.previousTo).toEqual(range.from);
  });
});

describe("zmiany względem poprzedniego okresu", () => {
  it("liczba ze znakiem i nazwą okresu", () => {
    expect(describeCountChange(23, 18, "7d")).toEqual({ text: "+5 vs poprzedni tydzień", trend: "up" });
    expect(describeCountChange(4, 9, "30d")).toEqual({ text: "-5 vs poprzednie 30 dni", trend: "down" });
    expect(describeCountChange(3, 3, "quarter")).toEqual({ text: "0 vs poprzedni kwartał", trend: "flat" });
  });

  it("konwersja z jednym miejscem po przecinku i zmiana w punktach procentowych", () => {
    const current = conversionRate(7, 48);
    expect(formatConversion(current)).toBe("14,6%");
    expect(describeConversionChange(current, conversionRate(5, 40))).toEqual({ text: "+2,1 pp", trend: "up" });
    expect(describeConversionChange(conversionRate(1, 10), conversionRate(1, 10))).toEqual({ text: "0,0 pp", trend: "flat" });
  });

  it("bez nowych leadów nie ma konwersji ani porównania", () => {
    expect(conversionRate(2, 0)).toBeNull();
    expect(formatConversion(null)).toBe("–");
    expect(describeConversionChange(0.1, null)).toBeNull();
  });
});

describe("procenty i słupki", () => {
  it("udział całkowity", () => {
    expect(formatShare(31, 48)).toBe("65%");
    expect(formatShare(48, 48)).toBe("100%");
    expect(formatShare(3, 0)).toBe("0%");
  });

  it("udziały źródeł sumują się do 100", () => {
    const shares = sourceShares({ form: 1, phone: 1, import: 1, referral: 0 });
    expect(shares).toEqual({ form: 34, phone: 33, import: 33, referral: 0 });
    expect(sourceShares({ form: 0, phone: 0, import: 0, referral: 0 })).toEqual({ form: 0, phone: 0, import: 0, referral: 0 });

    const uneven = sourceShares({ form: 31, phone: 9, import: 6, referral: 4 });
    expect(uneven).toEqual({ form: 62, phone: 18, import: 12, referral: 8 });
    expect(Object.values(sourceShares({ form: 7, phone: 7, import: 7, referral: 0 })).reduce((a, b) => a + b)).toBe(100);
  });

  it("słupek względem najdłuższego, małe wartości z minimum", () => {
    expect(barRatio(48, 48)).toBe(1);
    expect(barRatio(12, 48)).toBe(0.25);
    expect(barRatio(1, 1000)).toBe(0.02);
    expect(barRatio(0, 48)).toBe(0);
    expect(barRatio(0, 0)).toBe(0);
  });
});

describe("pluralPl", () => {
  it("odmienia jak po polsku", () => {
    const offers = (n: number) => `${n} ${pluralPl(n, "oferta", "oferty", "ofert")}`;
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 0].map(offers)).toEqual([
      "1 oferta",
      "2 oferty",
      "4 oferty",
      "5 ofert",
      "11 ofert",
      "12 ofert",
      "14 ofert",
      "21 ofert",
      "22 oferty",
      "0 ofert",
    ]);
  });
});
