import { cn } from "@/lib/cn";
import { initials } from "@/lib/leads";

const sizes = {
  sm: "size-5 text-[10px]",
  md: "size-6 text-[11px]",
  lg: "size-8 text-caption",
  xl: "size-10 text-small",
} as const;

/** Okrągły awatar z inicjałami. Bez `name` pokazuje kreskę (np. lead bez handlowca). */
export function Avatar({ name, size = "md", className }: { name?: string; size?: keyof typeof sizes; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-brand-subtle font-semibold text-fg-brand",
        sizes[size],
        className,
      )}
    >
      {name ? initials(name) : "–"}
    </span>
  );
}
