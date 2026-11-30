"use client";

import { Dialog } from "@base-ui/react/dialog";
import { CircleAlert } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

/**
 * Okno na środku ekranu (Figma: D09). Sterowane z zewnątrz (`open`), bo zwykle otwiera je pozycja menu
 * albo przycisk w innym miejscu niż samo okno. `trigger` to opcjonalny przycisk otwierający.
 * Treść istnieje tylko, gdy okno jest otwarte, więc formularz w środku za każdym razem zaczyna od zera.
 */
export function Modal({
  open,
  onOpenChange,
  trigger,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactElement;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger render={trigger} />}
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-fg/30 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-120 max-w-[calc(100vw-2rem)] -translate-1/2 flex-col gap-4 overflow-y-auto rounded-xl bg-surface px-6 pt-5.5 pb-5 shadow-lg outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Tytuł i opis okna, czytane też przez czytniki ekranu jako jego nazwa i opis. */
export function ModalHeader({ title, description }: { title: ReactNode; description?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Dialog.Title className="text-h2">{title}</Dialog.Title>
      {description && <Dialog.Description className="text-small text-fg-secondary">{description}</Dialog.Description>}
    </div>
  );
}

/** Przyciski na dole okna, wyrównane do prawej jak w Figmie. */
export function ModalActions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-2 pt-1">{children}</div>;
}

/** Zamyka okno; zwykle „Anuluj” albo „Gotowe”. */
export const ModalClose = Dialog.Close;

/** Komunikat błędu w oknie, z ikoną, a nie samym kolorem. */
export function ModalError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md bg-danger-subtle px-3 py-2.5 text-small text-fg-danger">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}
