"use client";

import { Menu } from "@base-ui/react/menu";
import { LogOut, MoreHorizontal } from "lucide-react";
import { useTransition } from "react";
import { signOutAction } from "./actions";

/** Przycisk „…” w stopce sidebara. Na razie jedna akcja, docelowo też ustawienia konta. */
export function UserMenu() {
  const [pending, startTransition] = useTransition();

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Menu konta"
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-sm text-fg-secondary outline-none hover:bg-sidebar-active focus-visible:ring-3 focus-visible:ring-brand/25 data-popup-open:bg-sidebar-active"
      >
        <MoreHorizontal aria-hidden className="size-5" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="top" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="min-w-44 rounded-lg bg-surface p-1 shadow-lg outline-none">
            <Menu.Item
              disabled={pending}
              // Menu zamyka się po kliknięciu, a akcja serwerowa przekierowuje na /login.
              onClick={() => startTransition(() => signOutAction())}
              className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-body text-fg outline-none data-disabled:text-fg-muted data-highlighted:bg-subtle"
            >
              <LogOut aria-hidden className="size-4 text-fg-secondary" />
              Wyloguj
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
