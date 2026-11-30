"use client";

import { Check, RotateCcw, X } from "lucide-react";
import { useActionState } from "react";
import { cn } from "@/lib/cn";
import { STATUS_LABEL, type LeadStatus } from "@/lib/leads";
import { changeStatusAction } from "./actions";

// Droga leada od „Nowy” do „Umowa”. „Utracony” jest z boku, bo można na niego przejść z każdego etapu.
const PATH = ["new", "contact", "offer", "won"] as const satisfies readonly LeadStatus[];

// Pełne nazwy klas (Tailwind musi widzieć je w kodzie w całości).
const CURRENT_CLASSES: Record<(typeof PATH)[number], string> = {
  new: "border-status-new-fg/40 bg-status-new-bg text-status-new-fg",
  contact: "border-status-contact-fg/40 bg-status-contact-bg text-status-contact-fg",
  offer: "border-status-offer-fg/40 bg-status-offer-bg text-status-offer-fg",
  won: "border-status-won-fg/40 bg-status-won-bg text-status-won-fg",
};

export function StatusStepper({ leadId, status }: { leadId: string; status: LeadStatus }) {
  const [state, formAction, pending] = useActionState(changeStatusAction.bind(null, leadId), null);
  const currentIndex = PATH.indexOf(status as (typeof PATH)[number]);
  const lost = status === "lost";

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Status leada" className="flex flex-wrap gap-2">
          {PATH.map((step, index) => {
            const isCurrent = index === currentIndex;
            const isDone = !lost && index < currentIndex;
            return (
              <button
                key={step}
                type="submit"
                name="status"
                value={step}
                disabled={pending || isCurrent}
                aria-pressed={isCurrent}
                className={cn(
                  "flex h-7.5 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-body transition-colors outline-none",
                  "focus-visible:ring-3 focus-visible:ring-brand/25 disabled:cursor-default",
                  isCurrent && cn(CURRENT_CLASSES[step], "font-medium"),
                  isDone && "border-transparent bg-subtle text-fg-secondary hover:bg-sidebar-active",
                  !isCurrent && !isDone && "border-border bg-surface text-fg-secondary hover:bg-hover",
                )}
              >
                {isDone && <Check aria-hidden className="size-4" />}
                {STATUS_LABEL[step]}
              </button>
            );
          })}
        </div>

        {lost ? (
          <span className="ml-auto flex items-center gap-3">
            <span className="text-body font-medium text-status-lost-fg">Lead utracony</span>
            <button
              type="submit"
              name="status"
              value="contact"
              disabled={pending}
              className="flex h-7.5 cursor-pointer items-center gap-1.5 rounded-md px-2 text-body text-fg-secondary outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25"
            >
              <RotateCcw aria-hidden className="size-4" />
              Przywróć do kontaktu
            </button>
          </span>
        ) : (
          <button
            type="submit"
            name="status"
            value="lost"
            disabled={pending}
            className="ml-auto flex h-7.5 cursor-pointer items-center gap-1.5 rounded-md px-2 text-body text-fg-secondary outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25"
          >
            <X aria-hidden className="size-4" />
            Oznacz jako utracony
          </button>
        )}
      </div>
      {state && "error" in state && (
        <p role="alert" className="text-small text-fg-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
