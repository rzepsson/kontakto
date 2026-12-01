import { describe, expect, it } from "vitest";
import { quickDateValue } from "./quick-dates";

describe("quickDateValue", () => {
  // 1 grudnia 2026, 14:20 w Polsce (zimą UTC+1).
  const now = new Date("2026-12-01T13:20:00Z");

  it("kolejne dni zawsze na 9:00 polskiego czasu", () => {
    expect(quickDateValue(1, now)).toBe("2026-12-02T09:00");
    expect(quickDateValue(3, now)).toBe("2026-12-04T09:00");
    expect(quickDateValue(7, now)).toBe("2026-12-08T09:00");
  });

  it("dziś to najbliższa pełna godzina, żeby termin nie był od razu zaległy", () => {
    expect(quickDateValue(0, now)).toBe("2026-12-01T15:00");
  });

  it("za tydzień przez zmianę czasu na letni dalej daje 9:00", () => {
    expect(quickDateValue(7, new Date("2027-03-25T10:00:00Z"))).toBe("2027-04-01T09:00");
  });
});
