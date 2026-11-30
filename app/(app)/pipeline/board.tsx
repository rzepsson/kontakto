"use client";

import { Menu } from "@base-ui/react/menu";
import { Calendar, CircleAlert, Clock, GripVertical, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition, type DragEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import type { PipelineCard, PipelineColumn } from "@/lib/dal/leads";
import { formatDayMonth } from "@/lib/dates";
import {
  describeNextContact,
  formatPln,
  LEAD_STATUSES,
  STATUS_LABEL,
  type LeadStatus,
  type NextContactTone,
} from "@/lib/leads";
import { StatusBadge } from "../leady/status-badge";
import { moveLeadAction } from "./actions";
import { findCard, moveCard } from "./board-state";

// Karty można przenosić na dwa sposoby: przeciągając myszą (natywne drag & drop, bez biblioteki)
// albo z menu pod uchwytem „⋮⋮”, które działa też z klawiatury i na telefonie.
// Karta przeskakuje od razu (useOptimistic), a serwer potwierdza zmianę w tle.

const DRAG_TYPE = "application/x-kontakto-lead";

type Move = { cardId: string; to: LeadStatus };

export function Board({ columns, now }: { columns: PipelineColumn[]; now: Date }) {
  const [optimisticColumns, applyMove] = useOptimistic(columns, (state, { cardId, to }: Move) =>
    moveCard(state, cardId, to, now),
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const move = (cardId: string, to: LeadStatus) => {
    if (findCard(optimisticColumns, cardId)?.status === to) return;
    setError(null);
    startTransition(async () => {
      applyMove({ cardId, to });
      // Gdy serwer odmówi (np. brak dostępu), useOptimistic sam cofnie kartę na miejsce.
      const result = await moveLeadAction(cardId, to);
      if (result) setError(result.error);
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {error && (
        <p role="alert" className="mx-5 mt-3 flex items-center gap-2 rounded-md bg-danger-subtle px-3 py-2 text-small text-fg-danger">
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          {error}
        </p>
      )}
      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-5 [scrollbar-width:thin]">
        {optimisticColumns.map((column) => (
          <Column key={column.status} column={column} now={now} onMove={move} />
        ))}
      </div>
    </div>
  );
}

function Column({
  column,
  now,
  onMove,
}: {
  column: PipelineColumn;
  now: Date;
  onMove: (cardId: string, to: LeadStatus) => void;
}) {
  const [dropTarget, setDropTarget] = useState(false);
  const hidden = column.count - column.cards.length;

  const acceptsDrop = (event: DragEvent) => event.dataTransfer.types.includes(DRAG_TYPE);

  return (
    <section
      aria-label={`${STATUS_LABEL[column.status]}: ${column.count}`}
      onDragOver={(event) => {
        if (!acceptsDrop(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setDropTarget(true);
      }}
      onDragLeave={(event) => {
        // dragleave przychodzi też przy przejściu nad kartą wewnątrz kolumny, wtedy podświetlenie zostaje.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(false);
      }}
      onDrop={(event) => {
        setDropTarget(false);
        const cardId = event.dataTransfer.getData(DRAG_TYPE);
        if (!cardId) return;
        event.preventDefault();
        onMove(cardId, column.status);
      }}
      className={cn(
        "flex w-70 shrink-0 flex-col rounded-lg bg-subtle transition-shadow",
        dropTarget && "ring-2 ring-brand/40",
      )}
    >
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <StatusBadge status={column.status} />
        <span className="text-small text-fg-muted tabular-nums">{column.count}</span>
        {column.total > 0 && (
          <span className="ml-auto text-small text-fg-secondary tabular-nums">{formatPln(column.total)}</span>
        )}
      </header>

      <ol className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 [scrollbar-width:thin]">
        {column.cards.map((card) => (
          <li key={card.id}>
            <Card card={card} now={now} onMove={onMove} />
          </li>
        ))}
        {column.cards.length === 0 && (
          <li className="grid h-20 place-items-center rounded-md border border-dashed border-border-strong text-small text-fg-muted">
            Brak leadów
          </li>
        )}
      </ol>
      {hidden > 0 && (
        <Link href="/leady" className="px-3 pb-3 text-small text-fg-muted hover:text-fg hover:underline">
          i jeszcze {hidden} na liście leadów
        </Link>
      )}
    </section>
  );
}

const TONE: Record<NextContactTone, { icon: LucideIcon; className: string }> = {
  overdue: { icon: CircleAlert, className: "text-fg-danger" },
  today: { icon: Clock, className: "text-fg-accent" },
  planned: { icon: Calendar, className: "text-fg-secondary" },
  unset: { icon: Calendar, className: "text-fg-muted" },
  closed: { icon: Calendar, className: "text-fg-muted" },
};

function Card({ card, now, onMove }: { card: PipelineCard; now: Date; onMove: (cardId: string, to: LeadStatus) => void }) {
  const [dragging, setDragging] = useState(false);
  const contact = describeNextContact(card.nextContactAt, card.status, now, { compact: true });
  const { icon: Icon, className: toneClass } = TONE[contact.tone];
  // Zamknięte leady zamiast terminu pokazują, kiedy podpisano umowę albo kiedy lead przepadł.
  const label =
    card.closedAt && card.status === "won"
      ? `podpisana ${formatDayMonth(card.closedAt, now)}`
      : card.closedAt && card.status === "lost"
        ? `utracony ${formatDayMonth(card.closedAt, now)}`
        : contact.label;

  return (
    <article
      draggable
      onDragStart={(event) => {
        // Przekazujemy samo id: dane karty tablica i tak ma u siebie.
        event.dataTransfer.setData(DRAG_TYPE, card.id);
        event.dataTransfer.effectAllowed = "move";
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      className={cn(
        "relative flex cursor-grab flex-col gap-1.5 rounded-lg border border-border bg-surface p-3 shadow-sm transition-opacity hover:border-border-strong",
        dragging && "opacity-50",
      )}
    >
      <div className="flex items-start gap-2">
        {/* Link rozciągnięty na całą kartę (after:inset-0), a menu leży nad nim (z-10). */}
        <Link
          href={`/leady/${card.id}`}
          draggable={false}
          className="flex-1 truncate text-h3 font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-brand/25"
        >
          {card.name}
        </Link>
        <MoveMenu card={card} onMove={onMove} />
      </div>
      {(card.interest || card.city) && (
        <p className="truncate text-small text-fg-muted">{[card.interest, card.city].filter(Boolean).join(" · ")}</p>
      )}
      <div className="flex items-center gap-2 pt-0.5 text-small">
        <span className={cn("flex min-w-0 flex-1 items-center gap-1.5", toneClass)}>
          <Icon aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{label}</span>
        </span>
        {card.offerValue !== null && <span className="font-medium text-fg tabular-nums">{formatPln(card.offerValue)}</span>}
        <span title={card.owner?.name ?? "Nieprzypisany"}>
          <Avatar name={card.owner?.name} size="sm" />
        </span>
      </div>
    </article>
  );
}

// Uchwyt ma z-10, żeby leżał nad linkiem rozciągniętym na kartę. Dlatego menu (w portalu na końcu <body>)
// potrzebuje z-50: bez tego uchwyty z kart poniżej wychodziłyby nad otwarte menu.
function MoveMenu({ card, onMove }: { card: PipelineCard; onMove: (cardId: string, to: LeadStatus) => void }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Przenieś lead ${card.name}`}
        className="relative z-10 -mt-0.5 -mr-1 grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm text-fg-muted outline-none hover:bg-subtle hover:text-fg focus-visible:ring-3 focus-visible:ring-brand/25"
      >
        <GripVertical aria-hidden className="size-4" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={4} className="z-50">
          <Menu.Popup className="min-w-44 rounded-lg bg-surface p-1 shadow-lg outline-none">
            <p className="px-2 pt-1 pb-1.5 text-caption text-fg-muted">Przenieś do</p>
            {LEAD_STATUSES.filter((status) => status !== card.status).map((status) => (
              <Menu.Item
                key={status}
                onClick={() => onMove(card.id, status)}
                className="flex h-8 cursor-pointer items-center rounded-sm px-2 outline-none data-highlighted:bg-subtle"
              >
                <StatusBadge status={status} />
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
