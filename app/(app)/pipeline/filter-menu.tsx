"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Sun, Users } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

const ICONS = { users: Users, sun: Sun } as const;

/**
 * Przycisk filtra z listą opcji. Każda opcja to zwykły link z innym adresem (filtry siedzą w URL),
 * więc działa też otwieranie w nowej karcie i przycisk „wstecz”.
 */
export function FilterMenu({
  icon,
  label,
  active,
  options,
}: {
  icon: keyof typeof ICONS;
  label: string;
  active: boolean;
  options: { label: string; href: string; selected: boolean }[];
}) {
  const Icon = ICONS[icon];
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          "flex h-7.5 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-body outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
          active ? "border-brand bg-brand-subtle text-fg-brand" : "border-border bg-surface text-fg-secondary hover:bg-hover",
        )}
      >
        <Icon aria-hidden className="size-4" />
        {label}
        <ChevronDown aria-hidden className="size-3.5 opacity-60" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={4} className="z-50">
          <Menu.Popup className="min-w-52 rounded-lg bg-surface p-1 shadow-lg outline-none">
            {options.map((option) => (
              <Menu.LinkItem
                key={option.href}
                render={<Link href={option.href} />}
                className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-body text-fg outline-none data-highlighted:bg-subtle"
              >
                <span className="flex-1">{option.label}</span>
                {option.selected && <Check aria-hidden className="size-4 text-fg-brand" />}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
