import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-md bg-brand text-[18px] font-bold text-fg-on-brand"
      >
        K
      </span>
      <span className="text-h2">Kontakto</span>
    </div>
  );
}
