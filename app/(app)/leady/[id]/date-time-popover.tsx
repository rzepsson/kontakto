"use client";

import { Popover } from "@base-ui/react/popover";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { atLocalTime, toLocalInputValue } from "@/lib/dates";

/**
 * Wybór daty i godziny w małym okienku. Używa natywnego <input type="datetime-local">:
 * działa z klawiatury, na telefonie otwiera systemowy kalendarz i nie wymaga dodatkowej biblioteki.
 */
export function DateTimePopover({
  children,
  triggerClassName,
  title,
  min,
  onPick,
}: {
  /** Zawartość przycisku otwierającego okienko. */
  children: ReactNode;
  triggerClassName?: string;
  title: string;
  min?: string;
  onPick: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        // Podpowiedź „jutro o 9:00” liczymy przy otwarciu, a nie przy renderze, bo zależy od bieżącej chwili.
        if (next && !value) setValue(toLocalInputValue(atLocalTime(new Date(), 1, "9:00")));
        setOpen(next);
      }}
    >
      <Popover.Trigger type="button" className={triggerClassName}>
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Popover.Popup className="flex w-64 flex-col gap-3 rounded-lg bg-surface p-3 shadow-lg outline-none">
            <Popover.Title className="text-label text-fg">{title}</Popover.Title>
            <input
              type="datetime-local"
              value={value}
              min={min}
              onChange={(event) => setValue(event.target.value)}
              className="h-9 w-full rounded-md border border-border-strong bg-surface px-2 text-body text-fg outline-none focus:border-border-focus focus:ring-3 focus:ring-brand/20"
            />
            <div className="flex justify-end gap-2">
              <Popover.Close render={<Button variant="ghost" size="sm" />}>Anuluj</Popover.Close>
              <Button
                size="sm"
                disabled={!value}
                onClick={() => {
                  onPick(value);
                  setOpen(false);
                }}
              >
                Ustaw
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
