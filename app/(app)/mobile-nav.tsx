import { Suspense } from "react";
import { getUnreadNotificationCount } from "@/lib/dal/notifications";
import { getCurrentUser } from "@/lib/dal/user";
import { MobileTabs, TabBar } from "./mobile-tabs";
import { ROLE_LABEL } from "./sidebar";

/** Dolny pasek zakładek na telefonie (Figma: MobileTabBar w ramkach M01–M05). Od szerokości tabletu jest sidebar. */
export function MobileNav() {
  return (
    // Licznik i rola są czytane przy każdym żądaniu, więc do tego czasu pasek stoi bez podświetlenia.
    <Suspense fallback={<TabBar />}>
      <Tabs />
    </Suspense>
  );
}

async function Tabs() {
  const [user, unread] = await Promise.all([getCurrentUser(), getUnreadNotificationCount()]);
  return (
    <MobileTabs
      unreadNotifications={unread}
      isManager={user.role === "manager"}
      user={{ name: user.name, role: ROLE_LABEL[user.role] }}
    />
  );
}
