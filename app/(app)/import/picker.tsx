"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Option = { value: string; label: string };

/**
 * Kontrolowany select bez etykiety nad polem (SelectField z components/ui jest do zwykłych formularzy).
 * `muted` to wygląd „Pomiń kolumnę” z Figmy: szare tło, bo kolumna nie trafi do importu.
 */
export function Picker({
  value,
  onValueChange,
  options,
  label,
  hint,
  muted,
  disabled,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: Option[];
  /** Nazwa pola dla czytników ekranu. */
  label: string;
  /** Dopisek za wybraną wartością, np. „3 wartości dopasowane”. */
  hint?: ReactNode;
  muted?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Select.Root
      value={value}
      onValueChange={(next) => next !== null && onValueChange(next)}
      items={options}
      disabled={disabled}
    >
      <Select.Trigger
        aria-label={label}
        className={cn(
          "flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border-strong bg-surface px-3 text-left text-body text-fg shadow-sm",
          "outline-none focus-visible:border-border-focus focus-visible:ring-3 focus-visible:ring-brand/20 data-popup-open:border-border-focus",
          "data-disabled:cursor-not-allowed data-disabled:bg-subtle data-disabled:text-fg-muted",
          muted && "bg-subtle text-fg-muted shadow-none",
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <Select.Value className="truncate" />
          {hint && <span className="truncate text-fg-secondary">· {hint}</span>}
        </span>
        <Select.Icon className="text-fg-muted">
          <ChevronDown aria-hidden className="size-4" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
          <Select.Popup className="max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-lg bg-surface p-1 shadow-lg outline-none">
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-body text-fg outline-none data-highlighted:bg-subtle"
              >
                <Select.ItemText className="flex-1">{option.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check aria-hidden className="size-4 text-fg-brand" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
