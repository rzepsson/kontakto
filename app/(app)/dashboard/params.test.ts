import { describe, expect, it } from "vitest";
import { periodFromParam, periodHref } from "./params";

describe("okres dashboardu w adresie", () => {
  it("czyta znane okresy, resztę zamienia na domyślne 7 dni", () => {
    expect(periodFromParam("30-dni")).toBe("30d");
    expect(periodFromParam("kwartal")).toBe("quarter");
    expect(periodFromParam(undefined)).toBe("7d");
    expect(periodFromParam("rok")).toBe("7d");
    expect(periodFromParam(["30-dni", "kwartal"])).toBe("7d");
  });

  it("domyślnego okresu nie dopisuje do adresu", () => {
    expect(periodHref("7d")).toBe("/dashboard");
    expect(periodHref("30d")).toBe("/dashboard?okres=30-dni");
    expect(periodHref("quarter")).toBe("/dashboard?okres=kwartal");
  });
});
