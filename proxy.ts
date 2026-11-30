import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Szybkie, optymistyczne przekierowania na podstawie samej obecności ciasteczka sesji.
// Prawdziwa weryfikacja sesji i uprawnień odbywa się na serwerze przy każdym odczycie danych.
export function proxy(request: NextRequest) {
  const hasSession = Boolean(getSessionCookie(request));
  const { pathname } = request.nextUrl;
  // Linki z zaproszenia i do zmiany hasła otwiera ktoś, kto nie jest (albo nie może się) zalogować,
  // a formularz wyceny to strona firmy dla klientów.
  const isPublic =
    pathname === "/login" ||
    pathname === "/wycena" ||
    pathname.startsWith("/zaproszenie/") ||
    pathname.startsWith("/nowe-haslo/");

  // Zalogowanych celowo nie odsyłamy z /login dalej. Przy nieważnym (np. wygasłym) ciasteczku
  // proxy uznałoby ich za zalogowanych, a strona za nie i powstałaby pętla przekierowań.
  if (!hasSession && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pomijamy API, pliki Next i statyczne zasoby.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
