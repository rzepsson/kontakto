import { cn } from "@/lib/cn";
import { STATUS_LABEL, type LeadStatus } from "@/lib/leads";

// Pełne nazwy klas zamiast składania `bg-status-${status}-bg`, bo Tailwind
// znajduje klasy w kodzie tylko wtedy, gdy są zapisane w całości.
const STATUS_CLASSES: Record<LeadStatus, { badge: string; dot: string }> = {
  new: { badge: "bg-status-new-bg text-status-new-fg", dot: "bg-status-new-fg" },
  contact: { badge: "bg-status-contact-bg text-status-contact-fg", dot: "bg-status-contact-fg" },
  offer: { badge: "bg-status-offer-bg text-status-offer-fg", dot: "bg-status-offer-fg" },
  won: { badge: "bg-status-won-bg text-status-won-fg", dot: "bg-status-won-fg" },
  lost: { badge: "bg-status-lost-bg text-status-lost-fg", dot: "bg-status-lost-fg" },
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  const classes = STATUS_CLASSES[status];
  return (
    <span className={cn("inline-flex h-5 items-center gap-1.25 rounded-sm pr-1.75 pl-1.5 text-caption", classes.badge)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", classes.dot)} />
      {STATUS_LABEL[status]}
    </span>
  );
}
