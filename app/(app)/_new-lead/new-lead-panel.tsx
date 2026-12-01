"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Form } from "@base-ui/react/form";
import { ChevronRight, CircleAlert, Plus, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { PhoneDuplicate } from "@/lib/dal/lead";
import { cn } from "@/lib/cn";
import { INTERESTS, STATUS_LABEL } from "@/lib/leads";
import { checkPhoneAction, createLeadAction } from "./actions";
import { QUICK_DATES, quickDateValue } from "./quick-dates";

/**
 * Przycisk „Dodaj lead” i panel z formularzem, wysuwany z prawej strony nad listą (Figma: D04).
 * Na telefonie panel zajmuje cały ekran (M04), a `floating` daje pływający przycisk nad listą.
 */
export function NewLeadPanel({
  assignable,
  floating = false,
}: {
  assignable: { id: string; name: string }[] | null;
  floating?: boolean;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className={buttonClassName({ className: floating ? "h-10 px-4 shadow-lg" : undefined })}>
        <Plus aria-hidden />
        Dodaj lead
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-fg/30 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-115 max-w-full flex-col bg-surface shadow-lg outline-none transition-transform duration-200 ease-out data-ending-style:translate-x-full data-starting-style:translate-x-full">
          {/* Formularz żyje tylko, gdy panel jest otwarty, więc po zamknięciu zaczyna się od zera. */}
          <NewLeadForm assignable={assignable} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** `assignable` = null oznacza handlowca: nie wybiera opiekuna, lead jest jego. */
function NewLeadForm({ assignable }: { assignable: { id: string; name: string }[] | null }) {
  const [state, formAction, pending] = useActionState(createLeadAction, null);
  const duplicate = usePhoneDuplicate();
  const [nextContact, setNextContact] = useState("");
  const formId = useId();

  return (
    <>
      {/* Na telefonie przyciski są u góry, jak w systemowych formularzach (Figma: M04), bo dół zasłania klawiatura.
          Zapisz leży poza formularzem, więc wskazuje go atrybutem `form`. */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-6 max-md:px-2">
        <Dialog.Close render={<Button variant="ghost" className="md:hidden" />}>Anuluj</Dialog.Close>
        <Dialog.Title className="text-h2 max-md:text-h3">Nowy lead</Dialog.Title>
        <Dialog.Close
          aria-label="Zamknij"
          className="grid size-8 cursor-pointer place-items-center rounded-md text-fg-secondary outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25 max-md:hidden"
        >
          <X aria-hidden className="size-5" />
        </Dialog.Close>
        <Button type="submit" form={formId} disabled={pending} className="md:hidden">
          {pending ? "Zapisuję…" : "Zapisz"}
        </Button>
      </div>
      <Form id={formId} action={formAction} errors={state?.errors} className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 max-md:px-4">
          {state?.formError && (
            <p role="alert" className="flex items-start gap-2 rounded-md bg-danger-subtle px-3 py-2.5 text-small text-fg-danger">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {state.formError}
            </p>
          )}

          <TextField name="name" label="Imię i nazwisko *" autoComplete="off" autoFocus disabled={pending} />

          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              name="phone"
              label="Telefon *"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              onChange={(event) => duplicate.check(event.currentTarget.value)}
              disabled={pending}
            />
            <TextField name="email" label="E-mail" type="email" autoComplete="off" disabled={pending} />
          </div>

          {duplicate.match && <DuplicateWarning match={duplicate.match} />}

          <TextField name="city" label="Miejscowość" autoComplete="off" disabled={pending} />

          <div className={assignable ? "grid gap-3 md:grid-cols-2" : undefined}>
            <SelectField
              name="interest"
              label="Zainteresowanie"
              placeholder="Wybierz"
              options={INTERESTS.map((interest) => ({ value: interest, label: interest }))}
              disabled={pending}
            />
            {assignable && (
              <SelectField
                name="ownerId"
                label="Handlowiec"
                defaultValue=""
                options={[{ value: "", label: "Nieprzypisany" }, ...assignable.map((rep) => ({ value: rep.id, label: rep.name }))]}
                disabled={pending}
              />
            )}
          </div>

          <div className="flex flex-col gap-2">
            <TextField
              name="nextContactAt"
              label="Następny kontakt"
              type="datetime-local"
              value={nextContact}
              onChange={(event) => setNextContact(event.currentTarget.value)}
              disabled={pending}
            />
            <QuickDates value={nextContact} onPick={setNextContact} disabled={pending} />
          </div>

          <TextField
            name="note"
            label="Notatka"
            placeholder="Np. dzwoniła sama, pyta o dofinansowanie…"
            autoComplete="off"
            disabled={pending}
          />
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-border px-6 py-4 max-md:hidden">
          <Dialog.Close render={<Button variant="secondary" />}>Anuluj</Dialog.Close>
          <Button type="submit" disabled={pending}>
            {pending ? "Zapisuję…" : "Zapisz lead"}
          </Button>
        </div>
      </Form>
    </>
  );
}

/** Chipy z najczęstszymi terminami, tylko na telefonie. Podświetlony jest ten, który zgadza się z polem. */
function QuickDates({ value, onPick, disabled }: { value: string; onPick: (value: string) => void; disabled: boolean }) {
  return (
    <div role="group" aria-label="Szybki wybór terminu" className="flex flex-wrap gap-2 md:hidden">
      {QUICK_DATES.map(({ key, label, days }) => {
        // Liczone przy renderze, więc „Dziś” może przestać się zgadzać po pełnej godzinie. Nic się wtedy nie psuje,
        // chip po prostu gaśnie, a pole zostaje z wybraną datą.
        const target = quickDateValue(days, new Date());
        const active = value === target;
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onPick(target)}
            className={cn(
              "flex h-8 cursor-pointer items-center rounded-md border px-3 text-body transition-colors outline-none",
              "focus-visible:ring-3 focus-visible:ring-brand/25 disabled:cursor-not-allowed",
              active ? "border-brand bg-brand-subtle text-fg-brand" : "border-border bg-surface text-fg-secondary hover:bg-hover",
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Sprawdza w tle, czy wpisywany numer jest już w CRM. Czeka, aż użytkownik przestanie pisać,
 * i ignoruje odpowiedzi do numeru, który zdążył się już zmienić.
 */
function usePhoneDuplicate() {
  const [match, setMatch] = useState<PhoneDuplicate | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef("");

  const check = (phone: string) => {
    latest.current = phone;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const result = await checkPhoneAction(phone);
      if (latest.current === phone) setMatch(result);
    }, 400);
  };

  return { match, check };
}

function DuplicateWarning({ match }: { match: PhoneDuplicate }) {
  return (
    <div role="status" className="flex gap-2.5 rounded-lg border border-accent bg-accent-subtle px-3.5 py-3">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-fg" />
      <div className="flex flex-col items-start gap-1.5">
        <p className="text-body font-medium text-fg">Ten numer już jest w CRM</p>
        {match.visible ? (
          <>
            <p className="text-small text-fg-secondary">
              {match.name} · {STATUS_LABEL[match.status]} · {match.ownerName ?? "Nieprzypisany"}. Otwórz istniejącego leada
              albo zapisz mimo to.
            </p>
            <Link href={`/leady/${match.id}`} className={buttonClassName({ variant: "secondary", size: "sm" })}>
              <ChevronRight aria-hidden />
              Otwórz lead
            </Link>
          </>
        ) : (
          <p className="text-small text-fg-secondary">
            {match.ownerName
              ? `Tego klienta prowadzi ${match.ownerName}.`
              : "Lead z tym numerem czeka w puli nieprzypisanych."}{" "}
            Możesz zapisać mimo to albo zapytać szefa zespołu.
          </p>
        )}
      </div>
    </div>
  );
}
