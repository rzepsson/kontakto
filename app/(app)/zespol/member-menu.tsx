"use client";

import { Menu } from "@base-ui/react/menu";
import { KeyRound, Link2, MoreHorizontal, ShieldCheck, UserCheck, UserMinus, UserRound, X, type LucideIcon } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Modal, ModalActions, ModalClose, ModalError, ModalHeader } from "@/components/ui/modal";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/cn";
import { pluralPl } from "@/lib/dashboard";
import { INVITE_TTL_HOURS, PASSWORD_RESET_TTL_HOURS, type MemberChange, type TeamRole } from "@/lib/team";
import {
  cancelInviteAction,
  changeRoleAction,
  deactivateAction,
  passwordLinkAction,
  reactivateAction,
  renewInviteAction,
  type ActionResult,
} from "./actions";
import { ShareLink } from "./share-link";

// Menu „…” w wierszu zespołu. Każda zmiana idzie przez okno z potwierdzeniem: to zmiany w cudzym
// dostępie do danych klientów, więc jeden przypadkowy klik nie powinien ich robić. W oknie jest
// też miejsce na błąd z serwera.

export type MenuMember = {
  id: string;
  name: string;
  role: TeamRole;
  active: boolean;
  openLeads: number;
  blocked: Record<MemberChange, string | null>;
};

type MemberDialog = "role" | "password" | "deactivate" | "reactivate";

export function MemberMenu({ member, reps }: { member: MenuMember; reps: { id: string; name: string }[] }) {
  const { dialog, open, show, close } = useDialog<MemberDialog>("role");
  // Powody tylko dla pozycji, które są w menu: nieaktywne konto ma „Aktywuj ponownie” zamiast „Dezaktywuj”.
  const shown: MemberChange[] = member.active ? ["change_role", "password_link", "deactivate"] : ["change_role", "password_link"];
  const reasons = [...new Set(shown.map((change) => member.blocked[change]).filter((reason) => reason !== null))];

  return (
    <>
      <RowMenu label={`Akcje: ${member.name}`} note={reasons.join(" ")}>
        <Item
          icon={member.role === "rep" ? ShieldCheck : UserRound}
          disabled={member.blocked.change_role !== null}
          onClick={() => show("role")}
        >
          {member.role === "rep" ? "Zmień rolę na szefa" : "Zmień rolę na handlowca"}
        </Item>
        <Item icon={KeyRound} disabled={member.blocked.password_link !== null} onClick={() => show("password")}>
          Link do zmiany hasła
        </Item>
        {member.active ? (
          <Item icon={UserMinus} danger disabled={member.blocked.deactivate !== null} onClick={() => show("deactivate")}>
            Dezaktywuj konto
          </Item>
        ) : (
          <Item icon={UserCheck} onClick={() => show("reactivate")}>
            Aktywuj ponownie
          </Item>
        )}
      </RowMenu>

      <Modal open={open} onOpenChange={(next) => !next && close()}>
        {dialog === "role" && <RoleStep member={member} onDone={close} />}
        {dialog === "password" && (
          <LinkStep
            title="Link do zmiany hasła"
            description={`Przez ten link ${member.name} ustawi nowe hasło. Działa raz, przez ${PASSWORD_RESET_TTL_HOURS} godziny, a po zmianie hasła wszystkie dotychczasowe sesje tego konta zostaną wylogowane.`}
            readyDescription={`Przekaż go tej osobie (${member.name}). Poprzedni link do zmiany hasła, jeśli był, już nie działa.`}
            linkLabel="Link do zmiany hasła"
            pathFor={(token) => `/nowe-haslo/${token}`}
            create={() => passwordLinkAction(member.id)}
          />
        )}
        {dialog === "deactivate" && <DeactivateStep member={member} reps={reps} onDone={close} />}
        {dialog === "reactivate" && (
          <ConfirmStep
            title="Aktywować konto ponownie?"
            description={`Na konto ${member.name} znowu będzie można się zalogować. Leady przekazane przy dezaktywacji zostają u obecnych opiekunów.`}
            confirmLabel="Aktywuj"
            run={() => reactivateAction(member.id)}
            onDone={close}
          />
        )}
      </Modal>
    </>
  );
}

function RoleStep({ member, onDone }: { member: MenuMember; onDone: () => void }) {
  const toManager = member.role === "rep";
  return (
    <ConfirmStep
      title={toManager ? "Zmienić rolę na szefa?" : "Zmienić rolę na handlowca?"}
      description={
        toManager
          ? `${member.name} zobaczy wszystkie leady w CRM, będzie przypisywać je zespołowi i zarządzać kontami. Obecne leady zostają przy tym koncie.`
          : `${member.name} zobaczy już tylko swoje leady i straci dostęp do zespołu, importu i nieprzypisanych.`
      }
      confirmLabel="Zmień rolę"
      run={() => changeRoleAction(member.id, toManager ? "manager" : "rep")}
      onDone={onDone}
    />
  );
}

// Base UI Select potrzebuje wartości dla każdej opcji, a „do puli” w bazie to null.
const POOL = "pool";

function DeactivateStep({
  member,
  reps,
  onDone,
}: {
  member: MenuMember;
  reps: { id: string; name: string }[];
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const targets = reps.filter((rep) => rep.id !== member.id);
  const leadsWord = pluralPl(member.openLeads, "otwarty lead", "otwarte leady", "otwartych leadów");

  const submit = (formData: FormData) => {
    const target = String(formData.get("leadsTo") ?? POOL);
    startTransition(async () => {
      const result = await deactivateAction(member.id, target === POOL ? null : target);
      if ("error" in result) setError(result.error);
      else onDone();
    });
  };

  return (
    <>
      <ModalHeader
        title="Dezaktywować konto?"
        description={`${member.name} nie zaloguje się już do CRM, a otwarte sesje zostaną od razu zamknięte. Konto zostaje na liście, więc można je później aktywować ponownie.`}
      />
      <form action={submit} className="flex flex-col gap-4">
        {error && <ModalError>{error}</ModalError>}
        {member.openLeads > 0 ? (
          <SelectField
            name="leadsTo"
            label={`Przekaż ${member.openLeads} ${leadsWord}`}
            defaultValue={POOL}
            options={[{ value: POOL, label: "Do puli nieprzypisanych" }, ...targets.map((rep) => ({ value: rep.id, label: rep.name }))]}
            description="Każdy lead dostanie wpis w historii. Umowy i utracone zostają przy tym koncie jako jego wyniki."
            disabled={pending}
          />
        ) : (
          <p className="text-small text-fg-secondary">To konto nie ma otwartych leadów, więc nic nie trzeba przekazywać.</p>
        )}
        <ModalActions>
          <ModalClose render={<Button variant="secondary" />}>Anuluj</ModalClose>
          <Button type="submit" variant="danger" disabled={pending}>
            {pending ? "Dezaktywuję…" : "Dezaktywuj"}
          </Button>
        </ModalActions>
      </form>
    </>
  );
}

export type MenuInvite = { id: string; name: string };

export function InviteMenu({ invite }: { invite: MenuInvite }) {
  const { dialog, open, show, close } = useDialog<"renew" | "cancel">("renew");

  return (
    <>
      <RowMenu label={`Akcje: zaproszenie dla ${invite.name}`}>
        <Item icon={Link2} onClick={() => show("renew")}>
          Nowy link
        </Item>
        <Item icon={X} danger onClick={() => show("cancel")}>
          Anuluj zaproszenie
        </Item>
      </RowMenu>

      <Modal open={open} onOpenChange={(next) => !next && close()}>
        {dialog === "renew" && (
          <LinkStep
            title="Nowy link do zaproszenia"
            description={`Poprzedni link dla ${invite.name} przestanie działać, a nowy będzie ważny ${INVITE_TTL_HOURS} godziny.`}
            readyDescription={`Przekaż go tej osobie (${invite.name}). Poprzedni link już nie działa.`}
            linkLabel="Link do zaproszenia"
            pathFor={(token) => `/zaproszenie/${token}`}
            create={() => renewInviteAction(invite.id)}
          />
        )}
        {dialog === "cancel" && (
          <ConfirmStep
            title="Anulować zaproszenie?"
            description={`Link dla ${invite.name} przestanie działać. Tę osobę zawsze można zaprosić ponownie.`}
            confirmLabel="Anuluj zaproszenie"
            cancelLabel="Wróć"
            danger
            run={() => cancelInviteAction(invite.id)}
            onDone={close}
          />
        )}
      </Modal>
    </>
  );
}

/** Okno, które tworzy link (nowe zaproszenie albo zmiana hasła), a potem pokazuje go do skopiowania. */
function LinkStep({
  title,
  description,
  readyDescription,
  linkLabel,
  pathFor,
  create,
}: {
  title: string;
  description: string;
  readyDescription: string;
  linkLabel: string;
  pathFor: (token: string) => string;
  create: () => Promise<ActionResult<string>>;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult<string> | null>(null);

  if (result && "value" in result) {
    return (
      <>
        <ModalHeader title="Link gotowy" description={readyDescription} />
        <ShareLink path={pathFor(result.value)} label={linkLabel} />
        <ModalActions>
          <ModalClose render={<Button />}>Gotowe</ModalClose>
        </ModalActions>
      </>
    );
  }

  return (
    <>
      <ModalHeader title={title} description={description} />
      {result && <ModalError>{result.error}</ModalError>}
      <ModalActions>
        <ModalClose render={<Button variant="secondary" />}>Anuluj</ModalClose>
        <Button disabled={pending} onClick={() => startTransition(async () => setResult(await create()))}>
          <Link2 aria-hidden />
          {pending ? "Tworzę…" : "Utwórz link"}
        </Button>
      </ModalActions>
    </>
  );
}

/**
 * Które okno pokazać i czy jest otwarte. Osobno, bo przy zamykaniu treść musi zostać do końca animacji;
 * gdyby rodzaj okna znikał od razu, przez chwilę widać by było pusty prostokąt.
 */
function useDialog<T extends string>(initial: T) {
  const [dialog, setDialog] = useState<T>(initial);
  const [open, setOpen] = useState(false);
  return {
    dialog,
    open,
    show: (next: T) => {
      setDialog(next);
      setOpen(true);
    },
    close: () => setOpen(false),
  };
}

/** Okno „na pewno?” z jedną akcją. Po sukcesie zamyka się, po błędzie pokazuje go w środku. */
function ConfirmStep({
  title,
  description,
  confirmLabel,
  cancelLabel = "Anuluj",
  danger = false,
  run,
  onDone,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  run: () => Promise<ActionResult>;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const confirm = () =>
    startTransition(async () => {
      const result = await run();
      if ("error" in result) setError(result.error);
      else onDone();
    });

  return (
    <>
      <ModalHeader title={title} description={description} />
      {error && <ModalError>{error}</ModalError>}
      <ModalActions>
        <ModalClose render={<Button variant="secondary" />}>{cancelLabel}</ModalClose>
        <Button variant={danger ? "danger" : "primary"} disabled={pending} onClick={confirm}>
          {confirmLabel}
        </Button>
      </ModalActions>
    </>
  );
}

/** Przycisk „…” i lista akcji. `note` wyjaśnia pod listą, czemu część akcji jest wyszarzona. */
function RowMenu({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        className="grid size-7 cursor-pointer place-items-center rounded-sm text-fg-secondary outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25 data-popup-open:bg-subtle"
      >
        <MoreHorizontal aria-hidden className="size-5" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-30">
          <Menu.Popup className="w-60 rounded-lg bg-surface p-1 shadow-lg outline-none">
            {children}
            {note && <p className="border-t border-border px-2 pt-2 pb-1.5 text-caption font-normal text-fg-muted">{note}</p>}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Item({
  icon: Icon,
  danger = false,
  disabled = false,
  onClick,
  children,
}: {
  icon: LucideIcon;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Menu.Item
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-body outline-none data-highlighted:bg-subtle",
        "data-disabled:cursor-not-allowed data-disabled:text-fg-muted",
        danger ? "text-fg-danger" : "text-fg",
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      {children}
    </Menu.Item>
  );
}
