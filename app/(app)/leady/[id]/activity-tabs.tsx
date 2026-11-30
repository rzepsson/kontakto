"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

/**
 * Zakładki nad historią. Klient tylko przełącza widok, a treść każdej zakładki
 * jest już wyrenderowana na serwerze i przychodzi tu gotowa.
 */
export function ActivityTabs({
  notesCount,
  all,
  notes,
  changes,
}: {
  notesCount: number;
  all: ReactNode;
  notes: ReactNode;
  changes: ReactNode;
}) {
  const tabClass =
    "flex h-9 cursor-pointer items-center gap-1.5 text-body text-fg-muted outline-none hover:text-fg data-active:font-medium data-active:text-fg focus-visible:text-fg focus-visible:underline";

  return (
    <Tabs.Root defaultValue="all" className="flex flex-col gap-5">
      <Tabs.List className="relative flex gap-5 border-b border-border">
        <Tabs.Tab value="all" className={tabClass}>
          Aktywność
        </Tabs.Tab>
        <Tabs.Tab value="notes" className={tabClass}>
          Notatki <span className="font-normal text-fg-muted tabular-nums">{notesCount}</span>
        </Tabs.Tab>
        <Tabs.Tab value="changes" className={tabClass}>
          Historia zmian
        </Tabs.Tab>
        <Tabs.Indicator className="absolute -bottom-px left-(--active-tab-left) h-0.5 w-(--active-tab-width) bg-fg transition-all" />
      </Tabs.List>
      <Tabs.Panel value="all">{all}</Tabs.Panel>
      <Tabs.Panel value="notes">{notes}</Tabs.Panel>
      <Tabs.Panel value="changes">{changes}</Tabs.Panel>
    </Tabs.Root>
  );
}
