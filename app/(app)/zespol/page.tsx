import { ArrowLeft, Lock, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClassName } from "@/components/ui/button";
import { canManageTeam, getTeam } from "@/lib/dal/team";
import { InviteDialog } from "./invite-dialog";
import { TeamTable, TeamTableSkeleton } from "./team-table";

export const metadata: Metadata = {
  title: "Zespół",
};

export default function TeamPage() {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2.5 border-b border-border px-5">
        <Users aria-hidden className="size-5 text-fg-secondary" />
        <h1 className="text-h2">Zespół</h1>
        <div className="ml-auto">
          <Suspense>
            <InviteButton />
          </Suspense>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        {/* Lista zależy od sesji (tylko szef), więc renderuje się przy żądaniu. */}
        <Suspense fallback={<TeamTableSkeleton />}>
          <TeamContent />
        </Suspense>
      </div>
    </main>
  );
}

async function InviteButton() {
  return (await canManageTeam()) ? <InviteDialog /> : null;
}

async function TeamContent() {
  if (!(await canManageTeam())) return <NoAccess />;
  return <TeamTable team={await getTeam()} now={new Date()} />;
}

// Handlowiec nie ma tej pozycji w menu, ale może trafić tu z adresu.
function NoAccess() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="grid size-12 place-items-center rounded-lg bg-subtle text-fg-secondary">
        <Lock aria-hidden className="size-5" />
      </span>
      <h2 className="text-h3">Zespołem zarządza szef</h2>
      <p className="max-w-90 text-body text-fg-secondary">
        Szef zaprasza nowe osoby, nadaje role i dezaktywuje konta. Jeśli coś trzeba zmienić w Twoim koncie, daj mu znać.
      </p>
      <Link href="/leady" className={buttonClassName({ variant: "secondary", className: "mt-1" })}>
        <ArrowLeft aria-hidden />
        Wróć do moich leadów
      </Link>
    </div>
  );
}
