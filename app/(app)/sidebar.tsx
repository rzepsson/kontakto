import { LayoutDashboard, List } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { getLeadCounts } from "@/lib/dal/leads";
import { getUnreadNotificationCount } from "@/lib/dal/notifications";
import { getCurrentUser } from "@/lib/dal/user";
import { SidebarNav } from "./sidebar-nav";
import { UserMenu } from "./user-menu";

const TEAM_NAME = "SłonecznaMoc";

export const ROLE_LABEL = { manager: "Szef zespołu", rep: "Handlowiec" } as const;

export function Sidebar() {
  return (
    // Na telefonie sidebar chowa się, a jego rolę przejmuje dolny pasek (mobile-nav.tsx).
    <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-sidebar p-3 max-md:hidden">
      <div className="flex h-10 items-center gap-2.5 px-2 pb-1">
        <LogoMark size="md" />
        <span className="truncate text-h3">{TEAM_NAME}</span>
      </div>

      {/* Sesja i liczniki są czytane przy każdym żądaniu, więc ta część dociąga się za resztą sidebara. */}
      <Suspense fallback={<NavFallback />}>
        <Nav />
      </Suspense>

      <div className="mt-auto">
        <Suspense fallback={<div className="h-12" />}>
          <CurrentUserCard />
        </Suspense>
      </div>
    </aside>
  );
}

async function Nav() {
  const [user, counts, unread] = await Promise.all([getCurrentUser(), getLeadCounts(), getUnreadNotificationCount()]);
  return <SidebarNav counts={counts} unreadNotifications={unread} isManager={user.role === "manager"} />;
}

// Zanim przyjdą dane, pokazujemy same główne linki, żeby nawigacja nie „skakała”.
function NavFallback() {
  return (
    <nav aria-label="Główna" className="flex flex-col gap-px">
      <Link href="/dashboard" className="flex h-7.5 items-center gap-2 rounded-sm px-2 text-body text-fg-secondary">
        <LayoutDashboard aria-hidden className="size-4" />
        Dashboard
      </Link>
      <Link href="/leady" className="flex h-7.5 items-center gap-2 rounded-sm px-2 text-body text-fg-secondary">
        <List aria-hidden className="size-4" />
        Leady
      </Link>
    </nav>
  );
}

async function CurrentUserCard() {
  const { name, role } = await getCurrentUser();
  return (
    <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
      <Avatar name={name} size="lg" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-label text-fg">{name}</span>
        <span className="truncate text-caption font-normal text-fg-muted">{ROLE_LABEL[role]}</span>
      </div>
      <UserMenu />
    </div>
  );
}
