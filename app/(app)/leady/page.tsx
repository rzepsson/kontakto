import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { getCurrentUser, type UserRole } from "@/lib/dal";
import { signOutAction } from "../actions";

export const metadata: Metadata = {
  title: "Leady",
};

export default function LeadsPage() {
  return (
    <main className="flex flex-1 flex-col items-start gap-4 p-8">
      <h1 className="text-h1">Leady</h1>
      {/* Sesja jest czytana przy każdym żądaniu, więc ta część dociąga się osobno, a nagłówek renderuje od razu. */}
      <Suspense fallback={<p className="text-small text-fg-muted">Sprawdzam sesję…</p>}>
        <CurrentUser />
      </Suspense>
    </main>
  );
}

const ROLE_LABEL: Record<UserRole, string> = { manager: "Szef zespołu", rep: "Handlowiec" };

async function CurrentUser() {
  const { name, email, role } = await getCurrentUser();

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-body text-fg-secondary">
        Zalogowano jako <strong className="font-medium text-fg">{name}</strong> ({email}), {ROLE_LABEL[role]}.
      </p>
      <form action={signOutAction}>
        <Button type="submit" variant="secondary">
          Wyloguj
        </Button>
      </form>
    </div>
  );
}
