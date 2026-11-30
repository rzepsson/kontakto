import { describe, expect, it } from "vitest";
import { filtersFromParams, pipelineHref } from "./params";

describe("filtry pipeline w adresie", () => {
  it("czyta filtry i odrzuca nieznane zainteresowania", () => {
    expect(filtersFromParams({ handlowiec: "abc", zainteresowanie: "Pompa ciepła", utraceni: "1" })).toEqual({
      owner: "abc",
      interest: "Pompa ciepła",
      showLost: true,
    });
    expect(filtersFromParams({ handlowiec: "nieprzypisani", zainteresowanie: "Rakieta" })).toEqual({
      owner: "unassigned",
      interest: undefined,
      showLost: false,
    });
  });

  it("zmiana jednego filtra zostawia pozostałe", () => {
    const filters = { owner: "unassigned", interest: "Fotowoltaika" } as const;
    expect(pipelineHref(filters, { showLost: true })).toBe(
      "/pipeline?handlowiec=nieprzypisani&zainteresowanie=Fotowoltaika&utraceni=1",
    );
    expect(pipelineHref(filters, { owner: undefined, interest: undefined })).toBe("/pipeline");
  });
});
