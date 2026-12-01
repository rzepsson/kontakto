import { Phone } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import type { LeadListItem } from "@/lib/dal/leads";
import { describeNextContact } from "@/lib/leads";
import { NextContact } from "./next-contact";
import { StatusBadge } from "./status-badge";

/**
 * Lead jako karta na telefonie (Figma: komponent LeadCard w M01 i M02), zamiast wiersza tabeli.
 * Cała karta prowadzi do leada, a słuchawka od razu dzwoni.
 */
export function LeadCard({ lead, showOwner, now }: { lead: LeadListItem; showOwner: boolean; now: Date }) {
  const overdue = describeNextContact(lead.nextContactAt, lead.status, now).tone === "overdue";
  const meta = [lead.interest, lead.city].filter(Boolean).join(" · ");
  const ownerName = lead.owner?.name ?? "Nieprzypisany";

  return (
    <article
      className={cn(
        "relative flex flex-col gap-3 rounded-lg border bg-surface p-4 shadow-sm",
        "has-[a[data-card-link]:focus-visible]:ring-3 has-[a[data-card-link]:focus-visible]:ring-brand/25",
        overdue ? "border-border-danger" : "border-border",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          {/* Rozciągnięty link zakrywa całą kartę; słuchawka leży nad nim (z-10), więc dalej jest osobnym celem. */}
          <Link
            href={`/leady/${lead.id}`}
            data-card-link
            className="truncate text-body font-medium text-fg outline-none after:absolute after:inset-0 after:rounded-lg"
          >
            {lead.name}
          </Link>
          {meta && <p className="truncate text-small text-fg-muted">{meta}</p>}
        </div>
        <StatusBadge status={lead.status} />
      </div>
      <div className="flex items-center justify-between gap-3 text-label">
        <NextContact at={lead.nextContactAt} status={lead.status} now={now} />
        {/* Szef widzi leady całego zespołu, więc karta mówi też, kto je prowadzi. Inicjały jak na kartach pipeline'u. */}
        {showOwner && (
          <span title={ownerName} className="ml-auto flex items-center">
            <Avatar name={lead.owner?.name} />
            <span className="sr-only">Handlowiec: {ownerName}</span>
          </span>
        )}
        <a
          href={`tel:${lead.phone.replace(/\s/g, "")}`}
          aria-label={`Zadzwoń: ${lead.name}, ${lead.phone}`}
          className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full bg-brand-subtle text-fg-brand outline-none hover:bg-brand/15 focus-visible:ring-3 focus-visible:ring-brand/25"
        >
          <Phone aria-hidden className="size-4.5" />
        </a>
      </div>
    </article>
  );
}
