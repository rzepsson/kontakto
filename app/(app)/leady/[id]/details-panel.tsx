import {
  Calendar,
  Check,
  CircleAlert,
  Clock,
  List,
  Mail,
  MapPin,
  Phone,
  SquareKanban,
  Sun,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { formatDate, formatRelativeDateTime } from "@/lib/dates";
import type { LeadDetails } from "@/lib/dal/lead";
import { describeNextContact, type LeadSource } from "@/lib/leads";
import { StatusBadge } from "../status-badge";
import { OwnerSelect } from "./owner-select";

const SOURCE_LONG: Record<LeadSource, string> = {
  form: "Formularz na stronie",
  phone: "Telefon",
  import: "Import z Excela",
  referral: "Polecenie",
};

const money = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 0 });

/** Prawa kolumna karty: wszystkie pola leada w jednym miejscu. */
export function DetailsPanel({
  lead,
  assignable,
  now,
}: {
  lead: LeadDetails;
  /** Lista handlowców do przypisania. Pusta dla handlowca, wtedy pole jest tylko do odczytu. */
  assignable: { id: string; name: string }[];
  now: Date;
}) {
  const nextContact = describeNextContact(lead.nextContactAt, lead.status, now);

  return (
    <aside aria-labelledby="details-title" className="flex flex-col gap-4">
      <h2 id="details-title" className="text-h3">
        Szczegóły
      </h2>
      <dl className="flex flex-col">
        <Row icon={SquareKanban} label="Status">
          <StatusBadge status={lead.status} />
        </Row>
        <Row icon={Clock} label="Następny kontakt">
          {lead.nextContactAt && nextContact.tone !== "closed" ? (
            <span
              className={cn(
                "flex items-center gap-1.5",
                nextContact.tone === "overdue" && "text-fg-danger",
                nextContact.tone === "today" && "text-fg-accent",
              )}
            >
              {nextContact.tone === "overdue" && <CircleAlert aria-hidden className="size-4 shrink-0" />}
              {formatRelativeDateTime(lead.nextContactAt, now)}
            </span>
          ) : (
            <Empty />
          )}
        </Row>
        <Row icon={Users} label="Handlowiec">
          {assignable.length > 0 ? (
            <OwnerSelect leadId={lead.id} owner={lead.owner} options={assignable} />
          ) : (
            <span className="flex items-center gap-1.5">
              <Avatar name={lead.owner?.name} size="sm" />
              {lead.owner?.name ?? "Nieprzypisany"}
            </span>
          )}
        </Row>
        <Row icon={Phone} label="Telefon">
          <a href={`tel:${lead.phone.replace(/\s/g, "")}`} className="tabular-nums hover:underline">
            {lead.phone}
          </a>
        </Row>
        <Row icon={Mail} label="E-mail">
          {lead.email ? (
            <a href={`mailto:${lead.email}`} className="block truncate hover:underline" title={lead.email}>
              {lead.email}
            </a>
          ) : (
            <Empty />
          )}
        </Row>
        <Row icon={MapPin} label="Miejscowość">
          {lead.city ?? <Empty />}
        </Row>
        <Row icon={Sun} label="Zainteresowanie">
          {lead.interest ?? <Empty />}
        </Row>
        <Row icon={TrendingUp} label="Wartość oferty">
          {lead.offerValue !== null ? <span className="tabular-nums">{money.format(lead.offerValue)}</span> : <Empty />}
        </Row>
        <Row icon={List} label="Źródło">
          {SOURCE_LONG[lead.source]}
        </Row>
        <Row icon={Check} label="Zgoda RODO">
          {lead.consentAt ? `Tak · ${formatDate(lead.consentAt, { withTime: true })}` : "Brak"}
        </Row>
        <Row icon={Calendar} label="Utworzono">
          {formatDate(lead.createdAt, { withTime: true })}
        </Row>
      </dl>
    </aside>
  );
}

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="grid min-h-8 grid-cols-[9rem_minmax(0,1fr)] items-center gap-2 py-0.5">
      <dt className="flex items-center gap-2 text-body text-fg-muted">
        <Icon aria-hidden className="size-4 shrink-0" />
        {label}
      </dt>
      <dd className="min-w-0 text-body text-fg">{children}</dd>
    </div>
  );
}

function Empty() {
  return <span className="text-fg-muted">—</span>;
}
