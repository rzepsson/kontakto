"use client";

import { Form } from "@base-ui/react/form";
import { ArrowLeft, Check, CircleAlert } from "lucide-react";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/cn";
import { HONEYPOT_FIELD } from "@/lib/public-form";
import { submitQuoteAction } from "./actions";
import { FORM_INTERESTS } from "./validation";

/** `children` to ukryte pole z czasem otwarcia formularza, renderowane na serwerze (page.tsx). */
export function QuoteForm({ children }: { children: ReactNode }) {
  // Nowy klucz montuje formularz od zera, razem ze stanem akcji. Tak działa „wyślij kolejne zapytanie”.
  const [round, setRound] = useState(0);
  return (
    <QuoteFormRound key={round} onRestart={() => setRound((value) => value + 1)}>
      {children}
    </QuoteFormRound>
  );
}

function QuoteFormRound({ children, onRestart }: { children: ReactNode; onRestart: () => void }) {
  const [state, formAction, pending] = useActionState(submitQuoteAction, null);
  // Pola tekstowe same chowają błąd po poprawce (Base UI Field). Kafelki i zgoda to zwykłe inputy,
  // więc pamiętamy, które z nich klient już poprawił po tej konkretnej odpowiedzi serwera.
  const [fixed, setFixed] = useState<{ after: typeof state; fields: string[] }>({ after: null, fields: [] });
  const markFixed = (field: string) =>
    setFixed((prev) => ({ after: state, fields: prev.after === state ? [...prev.fields, field] : [field] }));

  if (state?.status === "sent") return <QuoteSent firstName={state.firstName} phone={state.phone} onRestart={onRestart} />;

  const errors = state?.errors;
  const values = state?.values ?? {};
  const errorOf = (field: string) =>
    fixed.after === state && fixed.fields.includes(field) ? undefined : errors?.[field];

  return (
    <Form action={formAction} errors={errors} className="flex flex-col gap-3.5">
      <h2 className="text-h2 max-sm:sr-only">Zamów bezpłatną wycenę</h2>
      {state?.formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-border-danger/30 bg-danger-subtle px-3 py-2.5 text-small text-fg-danger"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p>{state.formError}</p>
        </div>
      )}

      <TextField name="name" label="Imię i nazwisko *" defaultValue={values.name} autoComplete="name" maxLength={120} disabled={pending} />
      <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-3">
        <TextField
          name="phone"
          label="Telefon *"
          type="tel"
          inputMode="tel"
          defaultValue={values.phone}
          autoComplete="tel"
          maxLength={30}
          disabled={pending}
        />
        <TextField
          name="city"
          label="Miejscowość"
          defaultValue={values.city}
          autoComplete="address-level2"
          maxLength={100}
          disabled={pending}
        />
      </div>
      <TextField
        name="email"
        label="E-mail (opcjonalnie)"
        type="email"
        defaultValue={values.email}
        autoComplete="email"
        maxLength={254}
        disabled={pending}
      />

      <InterestChips
        defaultValue={values.interest}
        error={errorOf("interest")}
        onChange={() => markFixed("interest")}
        disabled={pending}
      />
      <ConsentCheckbox
        defaultChecked={values.consent === "on"}
        error={errorOf("consent")}
        onChange={() => markFixed("consent")}
        disabled={pending}
      />

      {/* Pułapka na boty: człowiek tego pola nie widzi ani nie trafi do niego tabulatorem, a bot wypełnia wszystko. */}
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Strona internetowa
          <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      {children}

      <Button type="submit" disabled={pending} focusableWhenDisabled className="mt-0.5 w-full max-sm:h-10">
        {pending ? "Wysyłam…" : "Wyślij zapytanie"}
      </Button>
      <p className="text-caption text-fg-muted">Formularz obsługuje Kontakto · zapytanie trafia od razu do CRM</p>
    </Form>
  );
}

/** Jeden wybór z trzech, jak w projekcie. Zwykłe pola radio, więc działa klawiatura i czytnik ekranu. */
type ChoiceProps = { error?: string; onChange: () => void; disabled: boolean };

function InterestChips({ defaultValue, error, onChange, disabled }: ChoiceProps & { defaultValue?: string }) {
  return (
    <fieldset className="flex flex-col gap-2.5" aria-describedby={error ? "interest-error" : undefined}>
      <legend className="mb-2.5 text-label text-fg-secondary">Czym jesteś zainteresowany?</legend>
      <div className="flex flex-wrap gap-2">
        {FORM_INTERESTS.map((interest) => (
          <label
            key={interest}
            className={cn(
              "group flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-label text-fg-secondary select-none hover:bg-hover",
              "has-checked:border-brand has-checked:bg-brand-subtle has-checked:text-fg-brand",
              "has-focus-visible:ring-3 has-focus-visible:ring-brand/25",
              "has-disabled:cursor-not-allowed has-disabled:opacity-60",
            )}
          >
            <input
              type="radio"
              name="interest"
              value={interest}
              defaultChecked={defaultValue === interest}
              onChange={onChange}
              disabled={disabled}
              className="sr-only"
            />
            <Check aria-hidden className="hidden size-4 group-has-checked:block" />
            {interest}
          </label>
        ))}
      </div>
      {error && <FieldError id="interest-error">{error}</FieldError>}
    </fieldset>
  );
}

function ConsentCheckbox({ defaultChecked, error, onChange, disabled }: ChoiceProps & { defaultChecked: boolean }) {
  return (
    <div className="flex flex-col gap-1.5 pt-0.5">
      <label className="flex cursor-pointer items-start gap-2.5 text-small text-fg-secondary">
        <input
          type="checkbox"
          name="consent"
          defaultChecked={defaultChecked}
          onChange={onChange}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "consent-error" : undefined}
          className="mt-0.5 size-4 shrink-0 cursor-pointer accent-brand"
        />
        <span>
          Zgadzam się na kontakt telefoniczny w sprawie wyceny. Administratorem danych jest SłonecznaMoc (firma
          fikcyjna). *
        </span>
      </label>
      {error && <FieldError id="consent-error">{error}</FieldError>}
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-center gap-1 text-caption text-fg-danger">
      <CircleAlert aria-hidden className="size-3.5 shrink-0" />
      {children}
    </p>
  );
}

function QuoteSent({ firstName, phone, onRestart }: { firstName: string; phone: string; onRestart: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Formularz znika, więc fokus przenosimy na podziękowanie, żeby czytnik ekranu je odczytał.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="flex flex-col items-center gap-3 py-2 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-brand-subtle text-fg-secondary">
        <Check aria-hidden className="size-5" />
      </span>
      <h2 ref={heading} tabIndex={-1} className="text-h1 outline-none">
        Dziękujemy, {firstName}!
      </h2>
      <p className="text-small text-fg-secondary">
        Zapytanie trafiło do naszego zespołu. Doradca zadzwoni pod numer{" "}
        <span className="whitespace-nowrap">{phone}</span>, żeby umówić bezpłatną wycenę.
      </p>
      <Button variant="ghost" onClick={onRestart} className="mt-1">
        <ArrowLeft aria-hidden />
        Wyślij kolejne zapytanie
      </Button>
    </div>
  );
}
