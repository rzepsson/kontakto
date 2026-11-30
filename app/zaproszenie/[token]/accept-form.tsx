"use client";

import { Form } from "@base-ui/react/form";
import { CircleAlert } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { acceptInviteAction } from "./actions";
import { PASSWORD_MIN } from "@/lib/password";

export function AcceptForm({ token, name, email }: { token: string; name: string; email: string }) {
  const [state, formAction, pending] = useActionState(acceptInviteAction.bind(null, token), null);

  return (
    <Form action={formAction} errors={state?.errors} className="flex flex-col gap-4">
      {state?.formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-border-danger/30 bg-danger-subtle px-3 py-2.5 text-small text-fg-danger"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p>{state.formError}</p>
        </div>
      )}
      {/* Ukryty login pomaga menedżerom haseł zapisać hasło razem z właściwym adresem. */}
      <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
      <TextField name="name" label="Imię i nazwisko" defaultValue={state?.name ?? name} autoComplete="name" disabled={pending} />
      <TextField
        name="password"
        label="Hasło"
        type="password"
        autoComplete="new-password"
        autoFocus
        description={`Co najmniej ${PASSWORD_MIN} znaków.`}
        disabled={pending}
      />
      <TextField name="confirm" label="Powtórz hasło" type="password" autoComplete="new-password" disabled={pending} />
      <Button type="submit" disabled={pending} focusableWhenDisabled className="w-full max-sm:h-10">
        {pending ? "Zakładam konto…" : "Ustaw hasło i wejdź"}
      </Button>
    </Form>
  );
}
