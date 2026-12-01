import { ArrowLeft, Lock, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClassName } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";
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

      {/* `relative` trzyma ukryte etykiety dla czytników (sr-only) w obrębie przewijanej tabeli.
          Bez tego na telefonie poszerzały całą stronę. */}
      <div className="relative min-h-0 flex-1 overflow-auto">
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
    <StateMessage
      icon={Lock}
      title="Zespołem zarządza szef"
      className="h-full"
      action={
        <Link href="/leady" className={buttonClassName({ variant: "secondary" })}>
          <ArrowLeft aria-hidden />
          Wróć do moich leadów
        </Link>
      }
    >
      Szef zaprasza nowe osoby, nadaje role i dezaktywuje konta. Jeśli coś trzeba zmienić w Twoim koncie, daj mu znać.
    </StateMessage>
  );
}
