import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import type { TeamMember } from "@/lib/dal/dashboard";
import { formatPln } from "@/lib/leads";
import { pipelineHref } from "../pipeline/params";

/** Tabela zespołu dla szefa: stan leadów każdego handlowca teraz i umowy w wybranym okresie. */
export function TeamTable({ team, periodLabel }: { team: TeamMember[]; periodLabel: string }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border">
      <h2 className="px-4 pt-3.5 pb-3 text-h3">Zespół</h2>
      {/* Na telefonie kolumny się nie mieszczą, więc tabela przewija się w bok zamiast ucinać liczby. */}
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-small">
          <thead className="bg-hover text-left text-caption text-fg-muted">
            <tr>
              <th className="w-79 py-2 pl-4 font-medium">Handlowiec</th>
              <th className="w-37.5 py-2 font-medium">Aktywne leady</th>
              <th className="w-37.5 py-2 font-medium">Do kontaktu dziś</th>
              <th className="w-32.5 py-2 font-medium">Zaległe</th>
              <th className="w-40 py-2 font-medium">Oferty w toku</th>
              <th className="py-2 pr-4 font-medium">Umowy ({periodLabel})</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {team.length === 0 && (
              <tr className="border-t border-border">
                <td colSpan={6} className="px-4 py-3 text-fg-muted">
                  Brak aktywnych handlowców.
                </td>
              </tr>
            )}
            {team.map((member) => (
              <tr key={member.id} className="border-t border-border">
                <td className="py-2.5 pl-4">
                  {/* Klik w handlowca otwiera jego leady na tablicy pipeline. */}
                  <Link
                    href={pipelineHref({}, { owner: member.id })}
                    className="flex w-fit max-w-full items-center gap-2 rounded-sm text-label outline-none hover:underline focus-visible:ring-3 focus-visible:ring-brand/25"
                  >
                    <Avatar name={member.name} />
                    <span className="truncate">{member.name}</span>
                  </Link>
                </td>
                <td>{member.open}</td>
                <td className={cn("font-medium", member.today > 0 ? "text-fg-accent" : "text-fg-muted")}>{member.today}</td>
                <td className={cn("font-medium", member.overdue > 0 ? "text-fg-danger" : "text-fg-muted")}>
                  {member.overdue}
                </td>
                <td className={cn(member.offers === 0 && "text-fg-muted")}>
                  {member.offers > 0 ? `${member.offers} · ${formatPln(member.offersTotal)}` : 0}
                </td>
                <td className="pr-4">{member.won}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
