"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { assignAction } from "./actions";

// Base UI Select potrzebuje wartości dla każdej opcji, a „nieprzypisany” w bazie to null.
const UNASSIGNED = "unassigned";

/** Przypisanie leada do handlowca. Widzi to tylko szef; handlowiec ma w tym miejscu sam tekst. */
export function OwnerSelect({
  leadId,
  owner,
  options,
}: {
  leadId: string;
  owner: { id: string; name: string } | null;
  options: { id: string; name: string }[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const items = [{ value: UNASSIGNED, label: "Nieprzypisany" }, ...options.map((option) => ({ value: option.id, label: option.name }))];

  return (
    <div className="flex flex-col gap-1">
      <Select.Root
        items={items}
        value={owner?.id ?? UNASSIGNED}
        disabled={pending}
        onValueChange={(value) => {
          if (typeof value !== "string") return;
          setError(null);
          startTransition(async () => {
            const result = await assignAction(leadId, value === UNASSIGNED ? null : value);
            if (result && "error" in result) setError(result.error);
          });
        }}
      >
        <Select.Trigger
          aria-label="Handlowiec"
          className="-ml-2 flex h-7.5 max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-body text-fg outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25 data-disabled:opacity-60"
          title={owner?.name}
        >
          <Avatar name={owner?.name} size="sm" />
          {/* Długie nazwisko ucinamy wielokropkiem zamiast łamać na dwie linie; pełne jest w podpowiedzi. */}
          <Select.Value className={cn("truncate", !owner && "text-fg-muted")} />
          <Select.Icon className="shrink-0 text-fg-muted">
            <ChevronDown aria-hidden className="size-4" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner sideOffset={4} alignItemWithTrigger={false} align="start" className="z-50">
            <Select.Popup className="min-w-48 rounded-lg bg-surface p-1 shadow-lg outline-none">
              {items.map((item) => (
                <Select.Item
                  key={item.value}
                  value={item.value}
                  className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-body text-fg outline-none data-highlighted:bg-subtle"
                >
                  <Avatar name={item.value === UNASSIGNED ? undefined : item.label} size="sm" />
                  <Select.ItemText className="flex-1">{item.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check aria-hidden className="size-4 text-fg-brand" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
      {error && (
        <p role="alert" className="text-small text-fg-danger">
          {error}
        </p>
      )}
    </div>
  );
}
