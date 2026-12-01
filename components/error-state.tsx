"use client";

import { CircleAlert, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";

export type ErrorStateCopy = {
  title?: string;
  text?: string;
  /** h2, gdy błąd zastępuje tylko część strony z własnym nagłówkiem h1. */
  as?: "h1" | "h2";
};

/**
 * Nieoczekiwany błąd przy wczytywaniu (S03 w Figmie). Szczegółów błędu nie pokazujemy (Next i tak je ukrywa
 * w produkcji), tylko kod `digest`, po którym da się znaleźć ten sam błąd w logach serwera.
 */
export function ErrorState({
  error,
  retry,
  title = "Nie udało się wczytać tej strony",
  text = "Coś poszło nie tak po naszej stronie. Spróbuj ponownie za chwilę.",
  as = "h1",
  home,
  className,
}: ErrorStateCopy & {
  error: unknown;
  retry: () => void;
  /** Tylko tam, gdzie nie ma sidebara, z którego można przejść gdzie indziej. */
  home?: { href: string; label: string };
  className?: string;
}) {
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  useEffect(() => {
    // Błąd z komponentu klienckiego nie trafia do logów serwera, więc przynajmniej do konsoli przeglądarki.
    console.error(error);
  }, [error]);

  return (
    <StateMessage
      as={as}
      icon={CircleAlert}
      tone="danger"
      title={title}
      className={className}
      action={
        <>
          {/* retry pobiera dane od nowa, a nie tylko rysuje ponownie to, co się wysypało. */}
          <Button variant="secondary" onClick={() => retry()}>
            <RotateCw aria-hidden />
            Spróbuj ponownie
          </Button>
          {home && (
            <Link href={home.href} className={buttonClassName({ variant: "ghost" })}>
              {home.label}
            </Link>
          )}
        </>
      }
    >
      {text}
      {digest && (
        <span className="mt-1 block text-small text-fg-muted">
          Jeśli problem się powtarza, podaj kod błędu: <span className="font-mono">{digest}</span>
        </span>
      )}
    </StateMessage>
  );
}
