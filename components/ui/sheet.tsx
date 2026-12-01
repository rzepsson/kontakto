"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useLayoutEffect, useState, type ReactElement, type ReactNode } from "react";

/**
 * Panel wysuwany od dołu ekranu, na telefonie zamiast menu i bocznych paneli (menu „Więcej”, szczegóły leada).
 * `children` może być funkcją, która dostaje `close`, np. żeby zamknąć panel po kliknięciu linku.
 */
export function Sheet({
  trigger,
  title,
  children,
}: {
  trigger: ReactElement;
  title: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [open, setOpen] = useState(false);

  // Next ukrywa poprzednią stronę zamiast ją odmontować, więc bez tego po powrocie „wstecz”
  // panel byłby wciąż otwarty. Zamykamy go, gdy strona chowa się z widoku.
  useLayoutEffect(() => () => setOpen(false), []);

  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger render={trigger} />
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-fg/30 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex max-h-[calc(100dvh-3rem)] flex-col rounded-t-xl bg-surface shadow-lg outline-none transition-transform duration-200 ease-out data-ending-style:translate-y-full data-starting-style:translate-y-full">
          <div className="flex h-13 shrink-0 items-center justify-between border-b border-border pr-2 pl-4">
            <Dialog.Title className="text-h3">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Zamknij"
              className="grid size-10 cursor-pointer place-items-center rounded-md text-fg-secondary outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-brand/25"
            >
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 overflow-y-auto px-4 pt-3 pb-6">
            {typeof children === "function" ? children(close) : children}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
