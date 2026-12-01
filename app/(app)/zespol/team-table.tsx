import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import type { PendingInvite, TeamMember, TeamOverview } from "@/lib/dal/team";
import { describeInviteExpiry, formatLastActive, ROLE_LABEL } from "@/lib/team";
import { InviteMenu, MemberMenu } from "./member-menu";

// Tabela zespołu (Figma: D08). Kolejność jak w projekcie: aktywni, potem zaproszenia, na końcu nieaktywni.

type StatusTone = "active" | "pending" | "expired" | "inactive";

const DOT: Record<StatusTone, string> = {
  active: "bg-brand",
  pending: "bg-accent",
  expired: "bg-danger",
  inactive: "bg-fg-muted",
};

export function TeamTable({ team, now }: { team: TeamOverview; now: Date }) {
  const active = team.members.filter((member) => member.active);
  const inactive = team.members.filter((member) => !member.active);
  // Komu można przekazać leady przy dezaktywacji: aktywni handlowcy.
  const reps = active.filter((member) => member.role === "rep").map(({ id, name }) => ({ id, name }));

  return (
    <table className="w-full min-w-250 table-fixed text-body">
      <thead className="bg-hover text-left text-caption text-fg-muted">
        <tr>
          <th className="w-100 py-2 pl-5 font-medium">Użytkownik</th>
          <th className="w-40 py-2 font-medium">Rola</th>
          <th className="w-55 py-2 font-medium">Status</th>
          <th className="w-35 py-2 font-medium">Aktywne leady</th>
          <th className="py-2 font-medium">Ostatnio aktywny</th>
          <th className="w-14 py-2 pr-5">
            <span className="sr-only">Akcje</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {active.map((member) => (
          <MemberRow key={member.id} member={member} totalOpenLeads={team.totalOpenLeads} reps={reps} now={now} />
        ))}
        {team.invites.map((invite) => (
          <InviteRow key={invite.id} invite={invite} now={now} />
        ))}
        {inactive.map((member) => (
          <MemberRow key={member.id} member={member} totalOpenLeads={team.totalOpenLeads} reps={reps} now={now} />
        ))}
      </tbody>
    </table>
  );
}

function MemberRow({
  member,
  totalOpenLeads,
  reps,
  now,
}: {
  member: TeamMember;
  totalOpenLeads: number;
  reps: { id: string; name: string }[];
  now: Date;
}) {
  // Szef widzi wszystkie leady, więc u niego liczba „swoich” nic nie mówi.
  const leads = member.active && member.role === "manager" ? `wszystkie (${totalOpenLeads})` : member.openLeads;

  return (
    <tr className="h-15 border-b border-border">
      <PersonCell name={member.name} email={member.email} />
      <td className="truncate pr-4">{ROLE_LABEL[member.role]}</td>
      <StatusCell tone={member.active ? "active" : "inactive"}>{member.active ? "Aktywny" : "Nieaktywny"}</StatusCell>
      <td className="truncate pr-4 tabular-nums">{leads}</td>
      <td className="truncate pr-4 text-fg-muted">{formatLastActive(member.lastActiveAt, now, { isSelf: member.isSelf })}</td>
      <td className="pr-5 text-right">
        <MemberMenu
          member={{
            id: member.id,
            name: member.name,
            role: member.role,
            active: member.active,
            openLeads: member.openLeads,
            blocked: member.blocked,
          }}
          reps={reps}
        />
      </td>
    </tr>
  );
}

function InviteRow({ invite, now }: { invite: PendingInvite; now: Date }) {
  const expiry = describeInviteExpiry(invite.expiresAt, now);
  return (
    <tr className="h-15 border-b border-border">
      <PersonCell name={invite.name} email={invite.email} />
      <td className="truncate pr-4">{ROLE_LABEL[invite.role]}</td>
      <StatusCell tone={expiry.expired ? "expired" : "pending"}>
        {expiry.expired ? "Zaproszenie wygasło" : "Zaproszenie oczekuje"}
      </StatusCell>
      <td className="pr-4">—</td>
      <td className="truncate pr-4 text-fg-muted">{expiry.label}</td>
      <td className="pr-5 text-right">
        <InviteMenu invite={{ id: invite.id, name: invite.name }} />
      </td>
    </tr>
  );
}

function PersonCell({ name, email }: { name: string; email: string }) {
  return (
    <td className="py-2.5 pr-4 pl-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={name} size="lg" />
        <div className="flex min-w-0 flex-col gap-px">
          <span className="truncate">{name}</span>
          <span className="truncate text-small text-fg-muted">{email}</span>
        </div>
      </div>
    </td>
  );
}

function StatusCell({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <td className="pr-4">
      <span className="flex items-center gap-1.5">
        <span aria-hidden className={cn("size-1.75 shrink-0 rounded-full", DOT[tone])} />
        <span className="truncate">{children}</span>
      </span>
    </td>
  );
}

/** Szkielet o wymiarach tabeli, żeby po wczytaniu nic nie skakało. */
export function TeamTableSkeleton() {
  return (
    <div aria-busy className="min-w-250">
      <LoadingLabel>Wczytuję zespół…</LoadingLabel>
      <div className="h-8 bg-hover" />
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex h-15 items-center gap-2.5 border-b border-border px-5">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
  );
}
