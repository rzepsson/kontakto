"use server";

import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import {
  cancelInvite,
  changeMemberRole,
  createInvite,
  createPasswordLink,
  deactivateMember,
  reactivateMember,
  renewInvite,
  TeamChangeError,
} from "@/lib/dal/team";
import { parseInvite } from "./validation";

// Akcje ekranu „Zespół”. Same sprawdzają tylko kształt danych; uprawnienia i reguły (np. „nie można
// odebrać roli ostatniemu szefowi”) są w lib/dal/team.ts. Po udanej zmianie odświeżamy stronę,
// żeby lista, liczniki leadów i sidebar pokazały nowy stan.

export type InviteState =
  | {
      errors?: Record<string, string>;
      formError?: string;
      /** Wpisane dane, żeby nie znikały po błędzie (React czyści formularz po każdej akcji). */
      values: { name: string; email: string; role: string };
      token?: never;
    }
  | { token: string; errors?: never; formError?: never; values?: never }
  | null;

export async function inviteAction(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    role: String(formData.get("role") ?? ""),
  };
  const { data, errors } = parseInvite(formData);
  if (errors) return { errors, values };

  const result = await run(() => createInvite(data));
  if ("error" in result) return { formError: result.error, values };
  return { token: result.value.token };
}

export type ActionResult<T = true> = { error: string } | { value: T };

// Id kont Better Auth to krótkie ciągi znaków, zaproszeń to uuid. Dalej bazę pytamy już tylko przez parametry.
const accountId = z.string().min(1).max(100);
const inviteId = z.uuid();

export async function renewInviteAction(id: string): Promise<ActionResult<string>> {
  if (!inviteId.safeParse(id).success) return { error: "Nie ma takiego zaproszenia." };
  const result = await run(() => renewInvite(id));
  return "error" in result ? result : { value: result.value.token };
}

export async function cancelInviteAction(id: string): Promise<ActionResult> {
  if (!inviteId.safeParse(id).success) return { error: "Nie ma takiego zaproszenia." };
  return done(await run(() => cancelInvite(id)));
}

/** `leadsTo` = id handlowca, który przejmie otwarte leady, albo null = pula nieprzypisanych. */
export async function deactivateAction(id: string, leadsTo: string | null): Promise<ActionResult<number>> {
  if (!accountId.safeParse(id).success || !accountId.nullable().safeParse(leadsTo).success) {
    return { error: "Nieprawidłowe dane." };
  }
  return run(() => deactivateMember(id, leadsTo));
}

export async function reactivateAction(id: string): Promise<ActionResult> {
  if (!accountId.safeParse(id).success) return { error: "Nie ma takiego konta." };
  return done(await run(() => reactivateMember(id)));
}

export async function passwordLinkAction(id: string): Promise<ActionResult<string>> {
  if (!accountId.safeParse(id).success) return { error: "Nie ma takiego konta." };
  const result = await run(() => createPasswordLink(id));
  return "error" in result ? result : { value: result.value.token };
}

export async function changeRoleAction(id: string, role: string): Promise<ActionResult> {
  const parsed = z.enum(["manager", "rep"]).safeParse(role);
  if (!accountId.safeParse(id).success || !parsed.success) return { error: "Nieprawidłowe dane." };
  return done(await run(() => changeMemberRole(id, parsed.data)));
}

function done(result: ActionResult<unknown>): ActionResult {
  return "error" in result ? result : { value: true };
}

// Znane błędy z DAL pokazujemy szefowi, resztę (np. awarię bazy) tylko logujemy.
async function run<T>(change: () => Promise<T>): Promise<ActionResult<T>> {
  let value: T;
  try {
    value = await change();
  } catch (error) {
    // Przekierowanie na /login po wygaśnięciu sesji też jest w Next wyjątkiem, nie może tu utknąć.
    unstable_rethrow(error);
    if (error instanceof TeamChangeError) return { error: error.message };
    console.error("Zmiana w zespole nie powiodła się", error);
    return { error: "Nie udało się zapisać zmiany. Spróbuj ponownie." };
  }
  refresh();
  return { value };
}
