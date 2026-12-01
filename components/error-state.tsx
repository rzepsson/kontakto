"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";

/**
 * Treść plików error.tsx: nieoczekiwany błąd przy wczytywaniu strony (S03 w Figmie).
 * Szczegółów błędu nie pokazujemy (Next i tak je ukrywa w produkcji), tylko kod `digest`,
 * po którym da się znaleźć ten sam błąd w logach serwera.
 */
export function ErrorState({
  error,
  retry,
  home,
  className,
}: {
  error: unknown;
  retry: () => void;
  home: { href: string; label: string };
  className?: string;
}) {
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  useEffect(() => {
    // Błąd z komponentu klienckiego nie trafia do logów serwera, więc przynajmniej do konsoli przeglądarki.
    console.error(error);
  }, [error]);

  return (
    <StateMessage
      as="h1"
      icon={TriangleAlert}
      tone="danger"
      title="Nie udało się wczytać tej strony"
      className={className}
      action={
        <>
          {/* retry pobiera dane od nowa, a nie tylko rysuje ponownie to, co się wysypało. */}
          <Button onClick={() => retry()}>
            <RotateCw aria-hidden />
            Spróbuj ponownie
          </Button>
          <Link href={home.href} className={buttonClassName({ variant: "secondary" })}>
            {home.label}
          </Link>
        </>
      }
    >
      Coś poszło nie tak po naszej stronie. Spróbuj ponownie za chwilę.
      {digest && (
        <span className="mt-1 block text-small text-fg-muted">
          Jeśli problem się powtarza, podaj kod błędu: <span className="font-mono">{digest}</span>
        </span>
      )}
    </StateMessage>
  );
}
