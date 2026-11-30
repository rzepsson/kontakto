"use client";

import { Field } from "@base-ui/react/field";
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown, CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Option = { value: string; label: string };

/**
 * Pole wyboru z etykietą i komunikatem błędu, do formularzy obok TextField.
 * Wybrana wartość trafia do formularza pod `name`, więc działa ze zwykłymi akcjami serwerowymi.
 */
export function SelectField({
  name,
  label,
  options,
  placeholder,
  defaultValue,
  description,
  disabled,
  className,
}: {
  name: string;
  label: string;
  options: Option[];
  placeholder?: string;
  defaultValue?: string;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Field.Root name={name} className={cn("flex flex-col gap-1.5", className)}>
      <Field.Label className="text-label text-fg-secondary">{label}</Field.Label>
      <Select.Root name={name} items={options} defaultValue={defaultValue ?? null} disabled={disabled}>
        <Select.Trigger
          className={cn(
            "flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border-strong bg-surface px-3 text-left text-body text-fg shadow-sm",
            "outline-none focus-visible:border-border-focus focus-visible:ring-3 focus-visible:ring-brand/20",
            "data-disabled:cursor-not-allowed data-disabled:bg-subtle data-disabled:text-fg-muted data-popup-open:border-border-focus",
          )}
        >
          <Select.Value placeholder={placeholder} className="truncate data-placeholder:text-fg-muted" />
          <Select.Icon className="text-fg-muted">
            <ChevronDown aria-hidden className="size-4" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
            <Select.Popup className="max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-lg bg-surface p-1 shadow-lg outline-none">
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-body text-fg outline-none data-highlighted:bg-subtle"
                >
                  <Select.ItemText className="flex-1">{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check aria-hidden className="size-4 text-fg-brand" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
      <Field.Error
        className="flex items-center gap-1 text-caption text-fg-danger"
        render={(props) => (
          <div {...props}>
            <CircleAlert aria-hidden className="size-3.5 shrink-0" />
            <span>{props.children}</span>
          </div>
        )}
      />
      {description && <Field.Description className="text-caption font-normal text-fg-muted">{description}</Field.Description>}
    </Field.Root>
  );
}
