import { describe, expect, it } from "vitest";
import { atLocalTime } from "./dates";
import { describeNextContact, initials } from "./leads";

// Poniedziałek 30 listopada 2026, 12:00 czasu polskiego (CET, UTC+1).
const now = new Date("2026-11-30T11:00:00Z");

describe("describeNextContact", () => {
  it("dzisiejszy kontakt pokazuje godzinę, także gdy już minęła", () => {
    expect(describeNextContact(atLocalTime(now, 0, "16:00"), "contact", now)).toEqual({
      tone: "today",
      label: "Dziś, 16:00",
    });
    expect(describeNextContact(atLocalTime(now, 0, "8:15"), "new", now).label).toBe("Dziś, 8:15");
  });

  it("zaległe liczy w dniach kalendarzowych", () => {
    expect(describeNextContact(atLocalTime(now, -1, "23:30"), "new", now)).toEqual({
      tone: "overdue",
      label: "Zaległy: wczoraj",
    });
    expect(describeNextContact(atLocalTime(now, -3, "10:00"), "new", now).label).toBe("Zaległy: 3 dni");
  });

  it("na kartach pipeline zaległe opisuje krócej", () => {
    expect(describeNextContact(atLocalTime(now, -1, "10:30"), "contact", now, { compact: true }).label).toBe("wczoraj");
    expect(describeNextContact(atLocalTime(now, -3, "10:30"), "contact", now, { compact: true })).toEqual({
      tone: "overdue",
      label: "3 dni temu",
    });
    expect(describeNextContact(atLocalTime(now, 0, "10:30"), "new", now, { compact: true }).label).toBe("Dziś, 10:30");
  });

  it("jutro i dalsze terminy", () => {
    expect(describeNextContact(atLocalTime(now, 1, "9:00"), "offer", now).label).toBe("jutro, 9:00");
    expect(describeNextContact(atLocalTime(now, 2, "10:00"), "offer", now).label).toBe("śr., 2 gru");
  });

  it("północ w Polsce to już następny dzień, choć w UTC jeszcze poprzedni", () => {
    // 1 grudnia 00:30 w Polsce = 30 listopada 23:30 UTC.
    expect(describeNextContact(new Date("2026-11-30T23:30:00Z"), "new", now).label).toBe("jutro, 0:30");
  });

  it("brak terminu i leady zamknięte", () => {
    expect(describeNextContact(null, "contact", now)).toEqual({ tone: "unset", label: "Nie ustawiono" });
    expect(describeNextContact(atLocalTime(now, -5, "10:00"), "won", now)).toEqual({ tone: "closed", label: "—" });
  });
});

describe("atLocalTime", () => {
  it("uwzględnia czas letni", () => {
    const summer = new Date("2026-07-01T10:00:00Z");
    expect(atLocalTime(summer, 0, "9:00").toISOString()).toBe("2026-07-01T07:00:00.000Z");
    expect(atLocalTime(now, 0, "9:00").toISOString()).toBe("2026-11-30T08:00:00.000Z");
  });
});

describe("initials", () => {
  it("bierze pierwsze litery dwóch pierwszych członów", () => {
    expect(initials("Anna Przykładowa")).toBe("AP");
    expect(initials("Łukasz Fikcyjny")).toBe("ŁF");
    expect(initials("Jan Maria Rokita")).toBe("JM");
  });
});
