"use client";

import { Calendar, X } from "lucide-react";
import { useActionState, useState } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { formatRelativeDateTime, parseLocalDateTime } from "@/lib/dates";
import { addNoteAction, type ActionResult } from "./actions";
import { DateTimePopover } from "./date-time-popover";

/** Notatka z rozmowy, od razu z możliwością umówienia następnego kontaktu (tak się pracuje przy telefonie). */
export function NoteComposer({ leadId, now }: { leadId: string; now: Date }) {
  const [body, setBody] = useState("");
  const [nextContact, setNextContact] = useState("");
  const [state, formAction, pending] = useActionState(async (previous: ActionResult, formData: FormData) => {
    const result = await addNoteAction(leadId, previous, formData);
    // Po zapisaniu czyścimy pola. Przy błędzie zostawiamy wpisany tekst, żeby nie przepadł.
    if (result && "ok" in result) {
      setBody("");
      setNextContact("");
    }
    return result;
  }, null);

  const picked = nextContact ? parseLocalDateTime(nextContact) : null;

  return (
    <form
      action={formAction}
      className="flex flex-col rounded-lg border border-border-strong bg-surface shadow-sm focus-within:border-border-focus focus-within:ring-3 focus-within:ring-brand/20"
    >
      <label htmlFor="note-body" className="sr-only">
        Notatka z rozmowy
      </label>
      <textarea
        id="note-body"
        name="body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={2}
        maxLength={5000}
        placeholder="Dodaj notatkę z rozmowy…"
        className="field-sizing-content min-h-16 resize-none rounded-t-lg bg-transparent px-3.5 pt-3 text-body text-fg outline-none placeholder:text-fg-muted"
      />
      <input type="hidden" name="nextContactAt" value={nextContact} />

      <div className="flex flex-wrap items-center justify-end gap-2 px-2.5 pt-1 pb-2.5">
        {state && "error" in state && (
          <p role="alert" className="mr-auto pl-1 text-small text-fg-danger">
            {state.error}
          </p>
        )}
        {picked ? (
          <span className="flex items-center gap-1 rounded-md bg-brand-subtle py-1 pr-1 pl-2.5 text-label text-fg-brand">
            <Calendar aria-hidden className="size-3.5" />
            Następny kontakt: {formatRelativeDateTime(picked, now)}
            <button
              type="button"
              aria-label="Usuń termin następnego kontaktu"
              onClick={() => setNextContact("")}
              className="grid size-5 cursor-pointer place-items-center rounded-sm hover:bg-brand/10"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ) : (
          <DateTimePopover
            title="Następny kontakt"
            onPick={setNextContact}
            triggerClassName={buttonClassName({ variant: "ghost", size: "sm", className: "text-fg" })}
          >
            <Calendar aria-hidden />
            Następny kontakt
          </DateTimePopover>
        )}
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Zapisuję…" : "Zapisz notatkę"}
        </Button>
      </div>
    </form>
  );
}
