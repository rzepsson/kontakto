import { cn } from "@/lib/cn";

/**
 * Szary prostokąt w miejscu treści, która się jeszcze wczytuje. Wymiary daje się w `className`,
 * zgodne z gotową treścią, żeby po wczytaniu nic nie przeskakiwało. Pulsuje tylko, gdy system
 * nie prosi o ograniczenie animacji.
 */
export function Skeleton({ className }: { className: string }) {
  return <span aria-hidden className={cn("block rounded-sm bg-subtle motion-safe:animate-pulse", className)} />;
}

/** Tekst dla czytników ekranu w miejscu szkieletu (sam szkielet jest dla nich niewidoczny). */
export function LoadingLabel({ children }: { children: string }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  );
}
