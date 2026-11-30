"use client";

import { Form } from "@base-ui/react/form";
import { Link2, UserPlus } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal, ModalActions, ModalClose, ModalError, ModalHeader } from "@/components/ui/modal";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { INVITE_TTL_HOURS, ROLE_OPTION_LABEL } from "@/lib/team";
import { inviteAction } from "./actions";
import { ShareLink } from "./share-link";

/**
 * „Zaproś osobę” (Figma: D09). Aplikacja nie wysyła maili, więc zamiast „Wyślij zaproszenie” tworzymy
 * link, który szef sam przekazuje dalej, np. w komunikatorze.
 */
export function InviteDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button>
          <UserPlus aria-hidden />
          Zaproś osobę
        </Button>
      }
    >
      <InviteFlow />
    </Modal>
  );
}

function InviteFlow() {
  const [state, formAction, pending] = useActionState(inviteAction, null);

  if (state?.token) {
    return (
      <>
        <ModalHeader
          title="Zaproszenie gotowe"
          description={`Przekaż ten link zapraszanej osobie. Ustawi przez niego hasło i od razu wejdzie do CRM. Link jest ważny ${INVITE_TTL_HOURS} godziny.`}
        />
        <ShareLink path={`/zaproszenie/${state.token}`} label="Link do zaproszenia" />
        <ModalActions>
          <ModalClose render={<Button />}>Gotowe</ModalClose>
        </ModalActions>
      </>
    );
  }

  return (
    <>
      <ModalHeader
        title="Zaproś osobę do zespołu"
        description={`Utworzymy link do ustawienia hasła, który przekażesz tej osobie. Link jest ważny ${INVITE_TTL_HOURS} godziny.`}
      />
      <Form action={formAction} errors={state?.errors} className="flex flex-col gap-4">
        {state?.formError && <ModalError>{state.formError}</ModalError>}
        <TextField
          name="name"
          label="Imię i nazwisko"
          autoComplete="off"
          autoFocus
          defaultValue={state?.values?.name}
          disabled={pending}
        />
        <TextField
          name="email"
          label="E-mail"
          type="text"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={state?.values?.email}
          disabled={pending}
        />
        <SelectField
          name="role"
          label="Rola"
          defaultValue={state?.values?.role || "rep"}
          options={(["rep", "manager"] as const).map((role) => ({ value: role, label: ROLE_OPTION_LABEL[role] }))}
          description="Szef widzi wszystkie leady, przypisuje je i zarządza zespołem."
          disabled={pending}
        />
        <ModalActions>
          <ModalClose render={<Button variant="secondary" />}>Anuluj</ModalClose>
          <Button type="submit" disabled={pending}>
            <Link2 aria-hidden />
            {pending ? "Tworzę…" : "Utwórz zaproszenie"}
          </Button>
        </ModalActions>
      </Form>
    </>
  );
}
