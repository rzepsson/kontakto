import type { NextRequest } from "next/server";
import { searchLeads } from "@/lib/dal/leads";

// Wyniki dla okna „Szukaj”. Route Handler, a nie Server Action, bo akcje przeglądarka wysyła
// po kolei, jedna po drugiej: przy szybkim pisaniu każde zapytanie czekałoby na poprzednie,
// a tu nieaktualne żądanie można po prostu przerwać (AbortController w use-lead-search.ts).
// Uprawnienia sprawdza searchLeads; bez sesji getCurrentUser przekierowuje na /login.
export async function GET(request: NextRequest) {
  const result = await searchLeads(request.nextUrl.searchParams.get("q") ?? "");
  // Wyniki zależą od tego, kto pyta, więc nic po drodze nie może ich zapamiętać.
  return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
