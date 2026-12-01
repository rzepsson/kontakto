"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { LeadSearchHit } from "@/lib/dal/leads";
import { normalizeSearchQuery, PALETTE_MIN_QUERY } from "@/lib/search";

type Settled =
  | { status: "done"; query: string; items: LeadSearchHit[]; hasMore: boolean }
  | { status: "error"; query: string };

export type LeadSearchState =
  | { status: "idle" }
  /** `previous` to ostatnie wyniki, które można pokazać, zanim przyjdą nowe. */
  | { status: "loading"; query: string; previous?: Extract<Settled, { status: "done" }> }
  | Settled;

/** Ile czekamy po ostatnim naciśnięciu klawisza, zanim zapytamy serwer. */
const DEBOUNCE_MS = 200;

/**
 * Wyniki okna „Szukaj” dla wpisywanej frazy, z opóźnieniem przy pisaniu.
 * Spóźniona odpowiedź nigdy nie nadpisze nowszej: poprzednie żądanie przerywamy, a wynik
 * i tak pokazujemy tylko wtedy, gdy dotyczy frazy, która jest teraz w polu.
 */
export function useLeadSearch(rawQuery: string): LeadSearchState {
  const query = normalizeSearchQuery(rawQuery);
  const active = query.length >= PALETTE_MIN_QUERY;
  const [settled, setSettled] = useState<Settled | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/szukaj?${new URLSearchParams({ q: query })}`, {
          signal: controller.signal,
        });
        // Sesja wygasła w trakcie pracy: serwer odesłał na stronę logowania, więc tam przechodzimy.
        if (response.redirected) {
          router.push("/login");
          return;
        }
        if (!response.ok) throw new Error(`Wyszukiwanie zwróciło ${response.status}`);
        const data: { items: LeadSearchHit[]; hasMore: boolean } = await response.json();
        if (!controller.signal.aborted) setSettled({ status: "done", query, ...data });
      } catch (error) {
        // Przerwane celowo, bo użytkownik pisze dalej. To nie błąd.
        if (controller.signal.aborted) return;
        console.error(error);
        setSettled({ status: "error", query });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, active, router]);

  if (!active) return { status: "idle" };
  if (settled?.query === query) return settled;
  return { status: "loading", query, previous: settled?.status === "done" ? settled : undefined };
}
