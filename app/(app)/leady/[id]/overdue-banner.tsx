"use client";

import { Calendar, CircleAlert } from "lucide-react";
import { startTransition, useActionState } from "react";
import { buttonClassName } from "@/components/ui/button";
import { formatRelativeDateTime } from "@/lib/dates";
import { rescheduleAction } from "./actions";
import { DateTimePopover } from "./date-time-popover";

/** Czerwona ramka nad historią, gdy termin kontaktu minął. Pozwala od razu przesunąć go na później. */
export function OverdueBanner({ leadId, at, note, now }: { leadId: string; at: Date; note: string | null; now: Date }) {
  const [state, formAction, pending] = useActionState(rescheduleAction.bind(null, leadId), null);

  const pickDate = (value: string) => {
    const formData = new FormData();
    formData.set("when", "custom");
    formData.set("at", value);
    startTransition(() => formAction(formData));
  };

  return (
    <section
      aria-label="Zaległy kontakt"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-border-danger/20 bg-danger-subtle px-4 py-3.5"
    >
      <div className="flex min-w-60 flex-1 flex-col gap-1">
        <p className="flex items-center gap-1.5 text-body font-medium text-fg-danger">
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          Zaległy kontakt: {formatRelativeDateTime(at, now)}
        </p>
        {note && <p className="text-body text-fg-secondary">{note}</p>}
        {state && "error" in state && (
          <p role="alert" className="text-small text-fg-danger">
            {state.error}
          </p>
        )}
      </div>

      <form action={formAction} className="flex items-center gap-2">
        {/* Na telefonie bez podpisu, żeby trzy przyciski zmieściły się w jednym rzędzie (Figma: M03). */}
        <span className="text-body text-fg-muted max-md:hidden">Przesuń na:</span>
        <button type="submit" name="when" value="tomorrow" disabled={pending} className={buttonClassName({ variant: "secondary", size: "sm" })}>
          Jutro
        </button>
        <button type="submit" name="when" value="in3days" disabled={pending} className={buttonClassName({ variant: "secondary", size: "sm" })}>
          Za 3 dni
        </button>
        <DateTimePopover
          title="Następny kontakt"
          onPick={pickDate}
          triggerClassName={buttonClassName({ variant: "secondary", size: "sm" })}
        >
          <Calendar aria-hidden />
          Wybierz datę
        </DateTimePopover>
      </form>
    </section>
  );
}
