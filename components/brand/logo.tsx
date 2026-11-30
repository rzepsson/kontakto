import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-h2">Kontakto</span>
    </div>
  );
}

/** Sam znak „K”, np. obok nazwy zespołu w sidebarze. */
export function LogoMark({ size = "lg" }: { size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center bg-brand font-bold text-fg-on-brand",
        size === "lg" ? "size-8 rounded-md text-[18px]" : "size-6 rounded-sm text-[14px]",
      )}
    >
      K
    </span>
  );
}
