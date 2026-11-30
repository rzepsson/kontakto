import type { LeadView } from "@/lib/dal/leads";

// Szybkie widoki listy leadów. W adresie są po polsku (/leady?widok=zalegle),
// w kodzie po angielsku, tak jak reszta modelu danych.

export const VIEWS: { view: LeadView; param: string | null; label: string; managerOnly?: boolean }[] = [
  { view: "all", param: null, label: "Wszystkie" },
  { view: "today", param: "dzis", label: "Do kontaktu dziś" },
  { view: "overdue", param: "zalegle", label: "Zaległe" },
  // Handlowiec widzi tylko swoje leady, więc pula nieprzypisanych jest dla niego zawsze pusta.
  { view: "unassigned", param: "nieprzypisane", label: "Nieprzypisane", managerOnly: true },
];

export function viewFromParam(param: string | string[] | undefined): LeadView {
  return VIEWS.find((item) => item.param !== null && item.param === param)?.view ?? "all";
}

/** Numer strony z adresu (?strona=2). Wszystko, co nie jest dodatnią liczbą, to strona 1. */
export function pageFromParam(param: string | string[] | undefined): number {
  const page = Number(param);
  return Number.isInteger(page) && page > 1 ? Math.min(page, 10_000) : 1;
}

/** Adres listy dla widoku, z zachowaniem wyszukiwanej frazy. Zmiana widoku wraca na pierwszą stronę. */
export function viewHref(param: string | null, query?: string, page = 1) {
  const search = new URLSearchParams();
  if (param) search.set("widok", param);
  if (query) search.set("q", query);
  if (page > 1) search.set("strona", String(page));
  const qs = search.toString();
  return qs ? `/leady?${qs}` : "/leady";
}
