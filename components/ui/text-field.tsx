import { Field } from "@base-ui/react/field";
import { CircleAlert } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type TextFieldProps = Omit<ComponentProps<typeof Field.Control>, "className" | "name"> & {
  name: string;
  label: string;
  description?: ReactNode;
  className?: string;
};

export function TextField({ name, label, description, className, ...controlProps }: TextFieldProps) {
  return (
    <Field.Root name={name} className={cn("flex flex-col gap-1.5", className)}>
      <Field.Label className="text-label text-fg-secondary">{label}</Field.Label>
      <Field.Control
        className={cn(
          "h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-fg shadow-sm transition-[border-color,box-shadow]",
          "placeholder:text-fg-muted",
          "outline-none focus:border-border-focus focus:ring-3 focus:ring-brand/20",
          "data-invalid:border-border-danger data-invalid:focus:ring-danger/15",
          "data-disabled:bg-subtle data-disabled:text-fg-muted",
        )}
        {...controlProps}
      />
      {/* Błąd zawsze z ikoną, nie tylko kolorem (dostępność). */}
      <Field.Error
        className="flex items-center gap-1 text-caption text-fg-danger"
        render={(props) => (
          <div {...props}>
            <CircleAlert aria-hidden className="size-3.5 shrink-0" />
            <span>{props.children}</span>
          </div>
        )}
      />
      {description && <Field.Description className="text-caption text-fg-muted">{description}</Field.Description>}
    </Field.Root>
  );
}
