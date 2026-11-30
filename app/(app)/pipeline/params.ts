import type { PipelineFilters } from "@/lib/dal/leads";
import { INTERESTS } from "@/lib/leads";

// Filtry pipeline trzymamy w adresie (/pipeline?handlowiec=…&utraceni=1), żeby dało się je
// odświeżyć, wysłać komuś linkiem i cofnąć przyciskiem „wstecz”.

type SearchParams = Record<string, string | string[] | undefined>;

export function filtersFromParams(params: SearchParams): PipelineFilters {
  const owner = typeof params.handlowiec === "string" ? params.handlowiec : undefined;
  const interest = INTERESTS.find((item) => item === params.zainteresowanie);
  return {
    owner: owner === "nieprzypisani" ? "unassigned" : owner || undefined,
    interest,
    showLost: params.utraceni === "1",
  };
}

/** Adres pipeline z bieżącymi filtrami, po zmianie jednego z nich. */
export function pipelineHref(filters: PipelineFilters, change: Partial<PipelineFilters>) {
  const next = { ...filters, ...change };
  const search = new URLSearchParams();
  if (next.owner) search.set("handlowiec", next.owner === "unassigned" ? "nieprzypisani" : next.owner);
  if (next.interest) search.set("zainteresowanie", next.interest);
  if (next.showLost) search.set("utraceni", "1");
  const qs = search.toString();
  return qs ? `/pipeline?${qs}` : "/pipeline";
}
