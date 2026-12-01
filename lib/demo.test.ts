import { describe, expect, it } from "vitest";
import { DEMO_RESET_MINUTES, isDemoResetDue } from "./demo";

const now = new Date("2026-12-01T11:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe("isDemoResetDue", () => {
  it("resetuje, gdy danych jeszcze nigdy nie wgrano", () => {
    expect(isDemoResetDue(null, now)).toBe(true);
  });

  it("nie resetuje świeżych danych, żeby kolejna osoba nie skasowała pracy poprzedniej", () => {
    expect(isDemoResetDue(minutesAgo(0), now)).toBe(false);
    expect(isDemoResetDue(minutesAgo(DEMO_RESET_MINUTES - 1), now)).toBe(false);
  });

  it("resetuje, gdy minął ustalony czas", () => {
    expect(isDemoResetDue(minutesAgo(DEMO_RESET_MINUTES), now)).toBe(true);
    expect(isDemoResetDue(minutesAgo(24 * 60), now)).toBe(true);
  });
});
