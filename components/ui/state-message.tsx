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
 * Jeden wygląd dla wszystkich takich stanów (komponent EmptyState z Figmy).
 */
export function StateMessage({ icon: Icon, title, children, action, as: Heading = "h2", tone = "neutral", className }: StateMessageProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-16 text-center", className)}>
      <span
        className={cn(
          "grid size-12 place-items-center rounded-lg",
          tone === "danger" ? "bg-danger-subtle text-fg-danger" : "bg-subtle text-fg-secondary",
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <Heading className="text-h3">{title}</Heading>
      {children && <p className="max-w-90 text-body text-fg-secondary">{children}</p>}
      {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
