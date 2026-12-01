"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import {
  Bell,
  CircleAlert,
  LayoutDashboard,
  List,
  Search,
  SquareKanban,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import type { LeadSearchHit } from "@/lib/dal/leads";
import { pluralPl } from "@/lib/dashboard";
import { StatusBadge } from "../leady/status-badge";
import { viewHref } from "../leady/views";
import { useLeadSearch, type LeadSearchState } from "./use-lead-search";

// Okno „Szukaj” (Figma: D12). Otwiera je pozycja w sidebarze albo Ctrl+K / Cmd+K z dowolnego ekranu.
// Lista jest zwykłym Autocomplete z Base UI wbudowanym w okno (inline), więc strzałki, Enter,
// aria-activedescendant i ogłaszanie wyników dla czytników ekranu działają tak samo jak w Combobox.
// Pozycje są linkami: Enter „klika” podświetloną, a nawigację robi next/link.

const QUICK_LINKS: { href: string; label: string; icon: LucideIcon; managerOnly?: boolean }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/leady", label: "Leady", icon: List },
  { href: "/pipeline", label: "Pipeline", icon: SquareKanban },
  { href: "/powiadomienia", label: "Powiadomienia", icon: Bell },
  // Te ekrany są tylko dla szefa (lib/dal/import.ts, lib/dal/team.ts), tak jak w sidebarze.
  { href: "/import", label: "Import z Excela", icon: Upload, managerOnly: true },
  { href: "/zespol", label: "Zespół", icon: Users, managerOnly: true },
];

/** Tyle szarych wierszy pokazujemy, zanim przyjdą pierwsze wyniki. */
const SKELETON_ROWS = 3;

export function SearchDialog({
  isManager,
  trigger,
  open: openProp,
  onOpenChange,
}: {
  isManager: boolean;
  trigger?: ReactElement;
  /**
   * Okno sterowane z zewnątrz, np. z menu „Więcej” na telefonie, które samo się zamyka, zanim okno się otworzy.
   * Takie okno nie słucha Ctrl+K: skrót obsługuje okno z sidebara, inaczej otwierałyby się oba naraz.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [openState, setOpenState] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : openState;
  const setOpen = (next: boolean) => (controlled ? onOpenChange?.(next) : setOpenState(next));

  useEffect(() => {
    if (controlled) return;
    function onKeyDown(event: KeyboardEvent) {
      // Cmd na Macu, Ctrl wszędzie indziej. Przeglądarka ma pod tym skrótem własną wyszukiwarkę,
      // więc jej domyślne zachowanie wyłączamy.
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpenState((current) => !current);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [controlled]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      {trigger && <Dialog.Trigger render={trigger} />}
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-fg/30 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        {/* Treść istnieje tylko przy otwartym oknie, więc każde otwarcie zaczyna od pustego pola. */}
        <SearchPopup isManager={isManager} onClose={() => setOpen(false)} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchPopup({ isManager, onClose }: { isManager: boolean; onClose: () => void }) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const search = useLeadSearch(value);

  return (
    <Dialog.Popup
      initialFocus={inputRef}
      className="fixed top-4 left-1/2 md:top-24 z-50 flex max-h-[calc(100dvh-8rem)] w-140 max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col overflow-hidden rounded-xl bg-surface shadow-lg outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
    >
      {/* Nagłówek tylko dla czytników ekranu: w makiecie okno nie ma widocznego tytułu. */}
      <Dialog.Title className="sr-only">Szukaj</Dialog.Title>

      <Autocomplete.Root inline open mode="none" autoHighlight value={value} onValueChange={setValue}>
        <div className="border-b border-border p-3">
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
            />
            <Autocomplete.Input
              ref={inputRef}
              onKeyDown={(event) => {
                // Autocomplete na Esc najpierw czyści pole, a okno zamyka dopiero drugi Esc.
                // W stopce obiecujemy „Esc zamyka”, więc zamykamy od razu.
                if (event.key === "Escape") {
                  event.preventBaseUIHandler();
                  onClose();
                }
                // Póki wyniki się wczytują, podświetlona jest pozycja sprzed chwili (np. „Dashboard”
                // albo lead z poprzedniej frazy). Szybki Enter otworzyłby ją zamiast szukanego leada.
                if (event.key === "Enter" && search.status === "loading") {
                  event.preventDefault();
                  event.preventBaseUIHandler();
                }
              }}
              aria-label="Szukaj leadów"
              placeholder="Szukaj leadów…"
              className="h-9 w-full rounded-md border border-border-strong bg-surface pr-3 pl-9 text-body text-fg shadow-sm outline-none placeholder:text-fg-muted focus:border-border-focus focus:ring-3 focus:ring-brand/20"
            />
          </div>
        </div>

        <Autocomplete.List className="min-h-0 flex-1 overflow-y-auto">
          <LeadResults search={search} onClose={onClose} />

          <Autocomplete.Group className={cn("p-1.5", search.status !== "idle" && "border-t border-border")}>
            <GroupLabel>Przejdź do</GroupLabel>
            {QUICK_LINKS.filter((item) => isManager || !item.managerOnly).map(({ href, label, icon: Icon }) => (
              <Autocomplete.Item
                key={href}
                value={href}
                render={<Link href={href} onClick={onClose} />}
                className="flex h-7.5 items-center gap-2 rounded-sm px-2 text-body text-fg-secondary outline-none data-highlighted:bg-subtle data-highlighted:text-fg"
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                {label}
              </Autocomplete.Item>
            ))}
          </Autocomplete.Group>
        </Autocomplete.List>

        {/* Zawsze w drzewie, bo czytniki ekranu ogłaszają tylko zmiany treści istniejącego elementu. */}
        <Autocomplete.Status className="sr-only">{statusText(search)}</Autocomplete.Status>
      </Autocomplete.Root>

      <div className="flex items-center gap-4 border-t border-border bg-sidebar px-3.5 py-2 text-caption text-fg-muted">
        {/* Na telefonie nie ma klawiatury fizycznej, więc zamiast skrótów jest zwykły przycisk „Zamknij”. */}
        <span aria-hidden className="max-md:hidden">
          <kbd className="font-[inherit]">↑↓</kbd> wybór
        </span>
        <span aria-hidden className="max-md:hidden">
          <kbd className="font-[inherit]">Enter</kbd> otwiera
        </span>
        {/* Esc zamyka okno; przycisk jest dla czytników ekranu na dotyku, gdzie nie ma klawiatury. */}
        <Dialog.Close className="outline-none focus-visible:underline max-md:ml-auto max-md:h-8 max-md:text-label max-md:text-fg-secondary">
          <span aria-hidden className="max-md:hidden">
            <kbd className="font-[inherit]">Esc</kbd> zamyka
          </span>
          <span aria-hidden className="md:hidden">
            Zamknij
          </span>
          <span className="sr-only">Zamknij wyszukiwanie</span>
        </Dialog.Close>
      </div>
    </Dialog.Popup>
  );
}

function LeadResults({ search, onClose }: { search: LeadSearchState; onClose: () => void }) {
  if (search.status === "idle") return null;

  let content: ReactNode;
  if (search.status === "error") {
    content = (
      <p className="mx-2 my-1 flex items-start gap-2 rounded-md bg-danger-subtle px-3 py-2.5 text-small text-fg-danger">
        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        Nie udało się wyszukać. Sprawdź połączenie i wpisz frazę jeszcze raz.
      </p>
    );
  } else if (search.status === "loading" && !search.previous) {
    content = Array.from({ length: SKELETON_ROWS }, (_, index) => <ResultSkeleton key={index} />);
  } else {
    // Podczas wczytywania zostawiamy poprzednie wyniki, żeby lista nie migała przy każdym znaku.
    const { items, query } = search.status === "loading" ? search.previous! : search;
    content =
      items.length === 0 ? (
        <div className="flex flex-col gap-0.5 px-2 pt-1.5 pb-2.5">
          <p className="text-body font-medium text-fg">Brak leadów dla „{query}”</p>
          <p className="text-small text-fg-muted">Sprawdź pisownię albo wpisz kilka cyfr numeru telefonu.</p>
        </div>
      ) : (
        <>
          {items.map((lead) => (
            <LeadOption key={lead.id} lead={lead} onClose={onClose} />
          ))}
          <Autocomplete.Item
            value={`all:${query}`}
            render={<Link href={viewHref(null, query)} onClick={onClose} />}
            className="flex items-center gap-2.5 rounded-md py-2 pr-2.5 pl-3.5 text-label text-fg-brand outline-none data-highlighted:bg-subtle"
          >
            <List aria-hidden className="size-4 shrink-0" />
            Pokaż wszystkie wyniki dla „{query}”
          </Autocomplete.Item>
        </>
      );
  }

  return (
    <Autocomplete.Group
      aria-busy={search.status === "loading"}
      className={cn("flex flex-col gap-px p-1.5", search.status === "loading" && search.previous && "opacity-60")}
    >
      <GroupLabel>Leady</GroupLabel>
      {content}
    </Autocomplete.Group>
  );
}

function LeadOption({ lead, onClose }: { lead: LeadSearchHit; onClose: () => void }) {
  return (
    <Autocomplete.Item
      value={lead.id}
      render={<Link href={`/leady/${lead.id}`} onClick={onClose} />}
      className="flex items-center gap-2.5 rounded-md py-2 pr-2.5 pl-2 outline-none data-highlighted:bg-subtle"
    >
      <Avatar name={lead.name} size="lg" />
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate text-body font-medium text-fg">{lead.name}</span>
        <span className="truncate text-small text-fg-muted">
          {lead.phone}
          {lead.city && ` · ${lead.city}`}
        </span>
      </span>
      <StatusBadge status={lead.status} />
    </Autocomplete.Item>
  );
}

function ResultSkeleton() {
  return (
    <div aria-hidden className="flex items-center gap-2.5 py-2.5 pr-2.5 pl-2">
      <Skeleton className="size-8 rounded-full" />
      <span className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-2.5 w-28" />
      </span>
      <Skeleton className="h-5 w-14" />
    </div>
  );
}

function GroupLabel({ children }: { children: string }) {
  return (
    <Autocomplete.GroupLabel className="px-2 pt-1.5 pb-1 text-caption text-fg-muted">{children}</Autocomplete.GroupLabel>
  );
}

/** Co ogłosić czytnikowi ekranu po zmianie wyników. */
function statusText(search: LeadSearchState): string {
  switch (search.status) {
    case "idle":
      return "";
    case "loading":
      return "Szukam…";
    case "error":
      return "Nie udało się wyszukać.";
    case "done": {
      const count = search.items.length;
      if (count === 0) return `Brak leadów dla „${search.query}”.`;
      const shown = `${count} ${pluralPl(count, "lead", "leady", "leadów")}`;
      return search.hasMore ? `${shown}, na liście leadów jest ich więcej.` : `${shown}.`;
    }
  }
}
