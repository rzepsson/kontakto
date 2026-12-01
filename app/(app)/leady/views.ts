import type { LeadView } from "@/lib/dal/leads";

// Szybkie widoki listy leadów. W adresie są po polsku (/leady?widok=zalegle),
// w kodzie po angielsku, tak jak reszta modelu danych.

export const VIEWS: {
  view: LeadView;
  param: string | null;
  label: string;
  /** Krótsza etykieta chipa na telefonie, gdzie widoki przewijają się w jednym rzędzie. */
  shortLabel?: string;
  managerOnly?: boolean;
}[] = [
  { view: "all", param: null, label: "Wszystkie" },
  { view: "today", param: "dzis", label: "Do kontaktu dziś", shortLabel: "Dziś" },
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

export type EmptyListState = {
  /** Po tym strona dobiera ikonę. */
  kind: "page" | "search" | LeadView;
  title: string;
  text: string;
  action?: { label: string; href: string };
};

/** Co pokazać zamiast pustej listy: inny komunikat po wyszukiwaniu, inny w pustym widoku, inny na pustej liście. */
export function emptyListState({
  view,
  query,
  page,
  isManager,
}: {
  view: LeadView;
  query: string;
  page: number;
  isManager: boolean;
}): EmptyListState {
  const param = VIEWS.find((item) => item.view === view)?.param ?? null;
  const showAll = { label: "Pokaż wszystkie leady", href: "/leady" };

  // Stary link do dalszej strony, a lista w międzyczasie się skróciła.
  if (page > 1) {
    return {
      kind: "page",
      title: "Ta strona jest już pusta",
      text: "Lista skróciła się, od kiedy otwarto ten link.",
      action: { label: "Wróć na pierwszą stronę", href: viewHref(param, query) },
    };
  }
  if (query) {
    const shown = query.length > 40 ? `${query.slice(0, 40)}…` : query;
    return {
      kind: "search",
      title: `Nic nie pasuje do „${shown}”`,
      text: "Sprawdź pisownię albo szukaj po numerze telefonu lub miejscowości.",
      action: { label: "Wyczyść wyszukiwanie", href: viewHref(param) },
    };
  }
  switch (view) {
    case "today":
      return { kind: view, title: "Na dziś nic nie zaplanowano", text: "Terminy kontaktów ustawisz w karcie leada.", action: showAll };
    case "overdue":
      return { kind: view, title: "Wszystko na bieżąco", text: "Żaden kontakt nie czeka po terminie.", action: showAll };
    case "unassigned":
      return {
        kind: view,
        title: "Każdy lead ma opiekuna",
        text: "Tutaj trafią nowe leady z formularza i importu, gdy będą czekać na przypisanie.",
        action: showAll,
      };
    case "all":
      return isManager
        ? { kind: view, title: "Nie ma jeszcze leadów", text: "Dodaj pierwszego przyciskiem „Dodaj lead” albo zaimportuj listę z Excela." }
        : { kind: view, title: "Nie masz jeszcze leadów", text: "Szef przypisze Ci klientów, a nowych dodasz przyciskiem „Dodaj lead”." };
  }
}
