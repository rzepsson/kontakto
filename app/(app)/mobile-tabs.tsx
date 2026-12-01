"use client";

import {
  Bell,
  House,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  Search,
  SquareKanban,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition, type ComponentProps } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { SearchDialog } from "./_search/search-dialog";
import { signOutAction } from "./actions";

type Tab = "today" | "leads" | "notifications" | "more";

// Ekrany schowane pod „Więcej”. Import i zespół są tylko dla szefa (lib/dal/import.ts, lib/dal/team.ts).
const MORE_LINKS: { href: string; label: string; icon: LucideIcon; managerOnly?: boolean }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pipeline", label: "Pipeline", icon: SquareKanban },
  { href: "/import", label: "Import z Excela", icon: Upload, managerOnly: true },
  { href: "/zespol", label: "Zespół", icon: Users, managerOnly: true },
];

function activeTab(pathname: string): Tab | undefined {
  if (pathname === "/dzis") return "today";
  if (pathname === "/leady") return "leads";
  if (pathname === "/powiadomienia") return "notifications";
  if (MORE_LINKS.some((link) => pathname === link.href)) return "more";
}

export function MobileTabs({
  unreadNotifications,
  isManager,
  user,
}: {
  unreadNotifications: number;
  isManager: boolean;
  user: { name: string; role: string };
}) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);

  // Karta leada to ekran „w głąb” listy (Figma: M03): ma własny dolny pasek akcji i strzałkę powrotu.
  if (pathname.startsWith("/leady/")) return null;

  return (
    <>
      <TabBar
        active={activeTab(pathname)}
        unreadNotifications={unreadNotifications}
        more={
          <Sheet title="Więcej" trigger={<TabButton active={activeTab(pathname) === "more"} />}>
            {(close) => (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-3 px-2 pb-3">
                  <Avatar name={user.name} size="lg" />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-label text-fg">{user.name}</span>
                    <span className="truncate text-caption font-normal text-fg-muted">{user.role}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    // Najpierw zamykamy panel, a okno wyszukiwania otwiera się nad stroną, nie nad panelem.
                    close();
                    setSearchOpen(true);
                  }}
                  className={sheetItemClass(false)}
                >
                  <Search aria-hidden className="size-5 shrink-0" />
                  Szukaj
                </button>
                {MORE_LINKS.filter((link) => isManager || !link.managerOnly).map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onNavigate={close}
                    aria-current={pathname === href ? "page" : undefined}
                    className={sheetItemClass(pathname === href)}
                  >
                    <Icon aria-hidden className="size-5 shrink-0" />
                    {label}
                  </Link>
                ))}
                <div className="my-2 border-t border-border" />
                <SignOutButton />
              </div>
            )}
          </Sheet>
        }
      />
      <SearchDialog isManager={isManager} open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}

function SignOutButton() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      // Akcja serwerowa przekierowuje na /login.
      onClick={() => startTransition(() => signOutAction())}
      className={cn(sheetItemClass(false), "disabled:text-fg-muted")}
    >
      <LogOut aria-hidden className="size-5 shrink-0" />
      Wyloguj
    </button>
  );
}

function sheetItemClass(active: boolean) {
  return cn(
    "flex h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-body text-fg-secondary outline-none",
    "hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25",
    active && "bg-sidebar-active font-medium text-fg hover:bg-sidebar-active",
  );
}

const TABS: { tab: Exclude<Tab, "more">; href: string; label: string; icon: LucideIcon }[] = [
  { tab: "today", href: "/dzis", label: "Dziś", icon: House },
  { tab: "leads", href: "/leady", label: "Leady", icon: List },
  { tab: "notifications", href: "/powiadomienia", label: "Powiadomienia", icon: Bell },
];

/**
 * Sam wygląd paska. Bez `more` (np. zanim wczyta się sesja) „Więcej” jest nieaktywnym przyciskiem,
 * bo panel potrzebuje roli użytkownika.
 */
export function TabBar({
  active,
  unreadNotifications = 0,
  more,
}: {
  active?: Tab;
  unreadNotifications?: number;
  more?: React.ReactNode;
}) {
  return (
    <nav
      aria-label="Główna"
      className="flex shrink-0 border-t border-border bg-surface px-2 pt-1 pb-2 md:hidden"
    >
      {TABS.map(({ tab, href, label, icon: Icon }) => (
        <Link
          key={tab}
          href={href}
          aria-current={active === tab ? "page" : undefined}
          className={tabClass(active === tab)}
        >
          <TabIcon icon={Icon} active={active === tab} count={tab === "notifications" ? unreadNotifications : 0} />
          {label}
          {tab === "notifications" && unreadNotifications > 0 && (
            <span className="sr-only">, nieprzeczytane: {unreadNotifications}</span>
          )}
        </Link>
      ))}
      {more ?? <TabButton active={false} disabled />}
    </nav>
  );
}

/** Przycisk „Więcej”. Przyjmuje propsy od Dialog.Trigger z Base UI (onClick, aria-*). */
function TabButton({ active, ...props }: ComponentProps<"button"> & { active: boolean }) {
  return (
    <button type="button" {...props} className={tabClass(active)}>
      <TabIcon icon={Menu} active={active} />
      Więcej
    </button>
  );
}

function tabClass(active: boolean) {
  return cn(
    "flex flex-1 cursor-pointer flex-col items-center gap-0.75 py-1.5 text-caption outline-none",
    "focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:ring-inset rounded-md",
    active ? "text-fg" : "text-fg-muted",
  );
}

function TabIcon({ icon: Icon, active, count = 0 }: { icon: LucideIcon; active: boolean; count?: number }) {
  return (
    <span className={cn("relative grid h-7 w-12 place-items-center rounded-full", active && "bg-sidebar-active")}>
      <Icon aria-hidden className={cn("size-5", active ? "text-fg" : "text-fg-secondary")} />
      {/* Kropka zamiast liczby: na wąskim pasku liczba zasłaniałaby ikonę. */}
      {count > 0 && <span aria-hidden className="absolute top-0.5 right-3 size-2 rounded-full bg-brand ring-2 ring-surface" />}
    </span>
  );
}
