import { cn } from "@/lib/cn";

const tones = {
  neutral: "bg-subtle text-fg-secondary",
  accent: "bg-accent-subtle text-fg-accent",
  brand: "bg-brand text-fg-on-brand",
} as const;

/** Mała liczba obok etykiety, np. „Zaległe 2”. */
export function CountBadge({ count, tone = "neutral" }: { count: number; tone?: keyof typeof tones }) {
  return (
    <span className={cn("min-w-5 rounded-sm px-1.5 text-center text-caption tabular-nums", tones[tone])}>{count}</span>
  );
}
