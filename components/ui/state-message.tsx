import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type StateMessageProps = {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  /** Przyciski albo linki pod tekstem, np. „Wróć do listy”. */
  action?: ReactNode;
  /** h1, gdy komunikat zastępuje całą treść strony (404, brak dostępu), h2 wewnątrz strony z własnym nagłówkiem. */
  as?: "h1" | "h2";
  tone?: "neutral" | "danger";
  className?: string;
};

/**
 * Komunikat zamiast treści: pusta lista, brak dostępu, nie ma takiej strony, błąd wczytywania.
 * Jeden wygląd dla wszystkich takich stanów (komponent EmptyState z Figmy). Wyśrodkowanie w pionie
 * zależy od miejsca, więc wysokość (h-full, flex-1) podaje wywołujący przez className.
 */
export function StateMessage({ icon: Icon, title, children, action, as: Heading = "h2", tone = "neutral", className }: StateMessageProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 p-6 text-center", className)}>
      {/* W makiecie błąd różni się od reszty tylko tłem. Ikona zostaje szara, czerwona krzyczałaby za mocno. */}
      <span
        className={cn(
          "grid size-14 place-items-center rounded-md text-fg-secondary",
          tone === "danger" ? "bg-danger-subtle" : "bg-subtle",
        )}
      >
        <Icon aria-hidden className="size-6.5" />
      </span>
      <Heading className="text-h3">{title}</Heading>
      {children && <p className="max-w-88 text-body text-fg-secondary">{children}</p>}
      {action && <div className="flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
