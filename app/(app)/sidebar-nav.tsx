"use client";

import {
  Bell,
  CircleAlert,
  Clock,
  LayoutDashboard,
  List,
  Search,
  SquareKanban,
  Upload,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CountBadge } from "@/components/ui/count-badge";
import { cn } from "@/lib/cn";
import type { LeadCounts } from "@/lib/dal/leads";
import { SearchDialog } from "./_search/search-dialog";
import { viewHref, VIEWS } from "./leady/views";

// Klient, bo podświetlenie aktywnej pozycji zależy od adresu (ścieżka + ?widok=).

const VIEW_ICON: Partial<Record<keyof LeadCounts, LucideIcon>> = {
  today: Clock,
  overdue: CircleAlert,
  unassigned: UserPlus,
};

export function SidebarNav({
  counts,
  unreadNotifications,
  isManager,
}: {
  counts: LeadCounts;
  unreadNotifications: number;
  isManager: boolean;
}) {
  const pathname = usePathname();
  const currentView = useSearchParams().get("widok");
  const onLeads = pathname === "/leady";
  // Karta leada (/leady/…) też należy do sekcji „Leady”.
  const inLeads = onLeads || pathname.startsWith("/leady/");

  return (
    <nav aria-label="Główna" className="flex flex-col gap-px">
      {/* Przycisk, nie link: otwiera okno nad bieżącym ekranem. Podświetla się, gdy okno jest otwarte. */}
      <SearchDialog
        isManager={isManager}
        trigger={
          <button
            type="button"
            aria-keyshortcuts="Control+K Meta+K"
            className={cn(navItemClass(false), "data-popup-open:bg-sidebar-active data-popup-open:font-medium data-popup-open:text-fg")}
          >
            <Search aria-hidden className="size-4 shrink-0" />
            <span className="flex-1 truncate text-left">Szukaj</span>
          </button>
        }
      />
      <NavItem href="/dashboard" icon={LayoutDashboard} label="Dashboard" active={pathname === "/dashboard"} />
      <NavItem href="/leady" icon={List} label="Leady" active={inLeads && !(onLeads && currentView)} />
      <NavItem href="/pipeline" icon={SquareKanban} label="Pipeline" active={pathname === "/pipeline"} />
      <NavItem
        href="/powiadomienia"
        icon={Bell}
        label="Powiadomienia"
        count={unreadNotifications}
        countLabel="nieprzeczytane"
        active={pathname === "/powiadomienia"}
      />
      {/* Importuje tylko szef (lib/dal/import.ts), handlowiec tej pozycji nie widzi. */}
      {isManager && <NavItem href="/import" icon={Upload} label="Import z Excela" active={pathname === "/import"} />}
      {/* Zespołem zarządza tylko szef (lib/dal/team.ts). */}
      {isManager && <NavItem href="/zespol" icon={Users} label="Zespół" active={pathname === "/zespol"} />}

      <h2 className="px-2 pt-5 pb-1.5 text-caption text-fg-muted">Widoki</h2>
      {VIEWS.filter((item) => item.param && (isManager || !item.managerOnly)).map((item) => (
        <NavItem
          key={item.view}
          href={viewHref(item.param)}
          icon={VIEW_ICON[item.view]!}
          label={item.label}
          count={counts[item.view]}
          active={onLeads && currentView === item.param}
        />
      ))}
    </nav>
  );
}

/** Wygląd pozycji sidebara (komponent NavItem z Figmy), wspólny dla linków i przycisku „Szukaj”. */
function navItemClass(active: boolean) {
  return cn(
    "flex h-7.5 items-center gap-2 rounded-sm px-2 text-body text-fg-secondary transition-colors",
    "outline-none hover:bg-sidebar-active/60 focus-visible:ring-3 focus-visible:ring-brand/25",
    active && "bg-sidebar-active font-medium text-fg hover:bg-sidebar-active",
  );
}

function NavItem({
  href,
  icon: Icon,
  label,
  count,
  countLabel,
  active,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  count?: number;
  /** Co liczy licznik, dla czytników ekranu (sama liczba przy „Powiadomieniach” niewiele mówi). */
  countLabel?: string;
  active: boolean;
}) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={navItemClass(active)}>
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {/* Zero nie jest informacją, więc pusty licznik chowamy. */}
      {count ? <CountBadge count={count} tone="accent" /> : null}
      {count && countLabel ? <span className="sr-only">{countLabel}</span> : null}
    </Link>
  );
}
