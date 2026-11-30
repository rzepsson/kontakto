import { Calendar, CircleAlert, Clock, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { TIME_ZONE } from "@/lib/dates";
import { describeNextContact, type LeadStatus, type NextContactTone } from "@/lib/leads";

const TONE: Record<NextContactTone, { icon: LucideIcon; className: string }> = {
  overdue: { icon: CircleAlert, className: "text-fg-danger" },
  today: { icon: Clock, className: "text-fg-accent" },
  planned: { icon: Calendar, className: "text-fg" },
  unset: { icon: Calendar, className: "text-fg-muted" },
  closed: { icon: Calendar, className: "text-fg-muted" },
};

/** Komórka „Następny kontakt”: kolor i ikona mówią, czy termin jest dziś albo już minął. */
export function NextContact({ at, status, now }: { at: Date | null; status: LeadStatus; now: Date }) {
  const { tone, label } = describeNextContact(at, status, now);
  const { icon: Icon, className } = TONE[tone];

  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      <Icon aria-hidden className="size-4 shrink-0" />
      {/* Pełna data w podpowiedzi, bo etykieta typu „Zaległy: 3 dni” jej nie pokazuje. */}
      <time dateTime={at?.toISOString()} title={at?.toLocaleString("pl-PL", { timeZone: TIME_ZONE })}>
        {label}
      </time>
    </span>
  );
}
