"use client";

import { Form } from "@base-ui/react/form";
import { CircleAlert, LayoutDashboard, Phone } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { DEMO_RESET_MINUTES } from "@/lib/demo";
import { demoSignInAction, signInAction } from "./actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signInAction, null);

  return (
    <Form action={formAction} errors={state?.errors} className="flex flex-col gap-4">
      {state?.formError && <FormAlert>{state.formError}</FormAlert>}
      <TextField
        name="email"
        label="E-mail"
        type="text"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="imie.nazwisko@firma.pl"
        defaultValue={state?.email}
        disabled={pending}
      />
      <TextField
        name="password"
        label="Hasło"
        type="password"
        autoComplete="current-password"
        disabled={pending}
        description="Nie pamiętasz hasła? Poproś szefa zespołu o link do zmiany hasła."
      />
      <Button type="submit" disabled={pending} focusableWhenDisabled className="w-full max-sm:h-10">
        {pending ? "Logowanie…" : "Zaloguj się"}
      </Button>
    </Form>
  );
}

export function DemoLogin() {
  const [state, formAction, pending] = useActionState(demoSignInAction, null);

  return (
    <section
      aria-labelledby="demo-title"
      className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface px-4 pt-3.5 pb-4"
    >
      <h2 id="demo-title" className="text-body font-medium">
        Wersja demonstracyjna
      </h2>
      <p className="text-small text-fg-secondary">
        Zobacz CRM bez zakładania konta. Dane są fikcyjne i wracają do stanu początkowego przy wejściu, jeśli od
        ostatniego resetu minęło {DEMO_RESET_MINUTES} minut, więc śmiało możesz je zmieniać.
      </p>
      {state?.formError && <FormAlert>{state.formError}</FormAlert>}
      <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="submit"
          name="role"
          value="manager"
          variant="secondary"
          disabled={pending}
          focusableWhenDisabled
          className="w-full max-sm:h-10 sm:flex-1"
        >
          <LayoutDashboard aria-hidden />
          Wejdź jako szef
        </Button>
        <Button
          type="submit"
          name="role"
          value="rep"
          variant="secondary"
          disabled={pending}
          focusableWhenDisabled
          className="w-full max-sm:h-10 sm:flex-1"
        >
          <Phone aria-hidden />
          Wejdź jako handlowiec
        </Button>
      </form>
      <p className="text-small text-fg-secondary">
        Możesz też wysłać zapytanie jako klient z{" "}
        <Link href="/wycena" className="font-medium text-fg-brand underline-offset-2 hover:underline">
          formularza na stronie firmy
        </Link>
        , a potem znaleźć je jako szef w widoku „Nieprzypisane”.
      </p>
    </section>
  );
}

function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-border-danger/30 bg-danger-subtle px-3 py-2.5 text-small text-fg-danger"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}
