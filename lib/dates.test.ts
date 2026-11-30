import { describe, expect, it } from "vitest";
import { atLocalTime, formatDate, formatRelativeDateTime, parseLocalDateTime, toLocalInputValue } from "./dates";

// Poniedziałek 30 listopada 2026, 12:00 czasu polskiego (CET, UTC+1).
const now = new Date("2026-11-30T11:00:00Z");

describe("formatRelativeDateTime", () => {
  it("dziś, wczoraj i jutro słownie", () => {
    expect(formatRelativeDateTime(atLocalTime(now, 0, "10:30"), now)).toBe("dziś, 10:30");
    expect(formatRelativeDateTime(atLocalTime(now, -1, "15:42"), now)).toBe("wczoraj, 15:42");
    expect(formatRelativeDateTime(atLocalTime(now, 1, "9:00"), now)).toBe("jutro, 9:00");
  });

  it("dalsze daty liczbowo, z rokiem tylko gdy inny niż bieżący", () => {
    expect(formatRelativeDateTime(atLocalTime(now, -3, "11:20"), now)).toBe("27.11, 11:20");
    expect(formatRelativeDateTime(new Date("2025-11-27T10:20:00Z"), now)).toBe("27.11.2025, 11:20");
  });
});

describe("formatDate", () => {
  it("pełna data, opcjonalnie z godziną", () => {
    const date = atLocalTime(now, -4, "21:47");
    expect(formatDate(date)).toBe("26.11.2026");
    expect(formatDate(date, { withTime: true })).toBe("26.11.2026, 21:47");
  });
});

describe("parseLocalDateTime / toLocalInputValue", () => {
  it("wpisaną godzinę traktuje jako polską, także latem", () => {
    expect(parseLocalDateTime("2026-12-01T10:30")?.toISOString()).toBe("2026-12-01T09:30:00.000Z");
    expect(parseLocalDateTime("2026-07-01T10:30")?.toISOString()).toBe("2026-07-01T08:30:00.000Z");
  });

  it("odrzuca zły format", () => {
    expect(parseLocalDateTime("")).toBeNull();
    expect(parseLocalDateTime("jutro")).toBeNull();
    expect(parseLocalDateTime("2026-13-01T10:30")).toBeNull();
    expect(parseLocalDateTime("2026-12-01T25:00")).toBeNull();
  });

  it("w obie strony daje to samo", () => {
    const date = atLocalTime(now, 2, "8:05");
    expect(toLocalInputValue(date)).toBe("2026-12-02T08:05");
    expect(parseLocalDateTime(toLocalInputValue(date))).toEqual(date);
  });
});
