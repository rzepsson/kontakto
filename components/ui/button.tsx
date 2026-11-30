import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const variants = {
  primary: "bg-brand text-fg-on-brand hover:bg-brand-hover",
  secondary: "border border-border-strong bg-surface text-fg shadow-sm hover:bg-subtle",
  ghost: "text-fg-secondary hover:bg-subtle",
  danger: "bg-danger text-fg-on-brand hover:bg-danger-hover",
} as const;

const sizes = {
  md: "h-8 gap-1.5 px-3 [&_svg]:size-4",
  sm: "h-7 gap-1.5 px-2.5 [&_svg]:size-3.5",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

/** Klasy przycisku, także dla linków, które mają wyglądać jak przycisk (np. „Zadzwoń” jako tel:). */
export function buttonClassName({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md text-label whitespace-nowrap transition-colors select-none",
    "outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
    "data-disabled:cursor-not-allowed data-disabled:border-transparent data-disabled:bg-subtle data-disabled:text-fg-muted data-disabled:shadow-none",
    variants[variant],
    sizes[size],
    className,
  );
}

export type ButtonProps = Omit<ComponentProps<typeof BaseButton>, "className"> & {
  className?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({ variant, size, className, ...props }: ButtonProps) {
  return <BaseButton className={buttonClassName({ variant, size, className })} {...props} />;
}
