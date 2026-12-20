import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/cn";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Select an option",
  label,
  "aria-label": ariaLabel,
  disabled,
  className,
}: SelectProps) {
  const labelId = useId();

  return (
    <div className={cn("w-full space-y-1.5", className)}>
      {label ? (
        <span
          id={labelId}
          className="block text-xs font-medium text-content-secondary"
        >
          {label}
        </span>
      ) : null}

      <SelectPrimitive.Root
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          aria-labelledby={label ? labelId : undefined}
          aria-label={!label ? (ariaLabel ?? placeholder) : undefined}
          className={cn(
            "inline-flex w-full h-11 md:h-9 items-center justify-between gap-2 rounded-md whitespace-nowrap",
            "bg-surface border border-border px-3 text-sm text-content-primary",
            "hover:border-border-strong transition-colors duration-150",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "data-[placeholder]:text-content-muted",
          )}
        >
          <span className="truncate">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown
              className="h-4 w-4 text-content-muted shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            className={cn(
              "z-50 min-w-[var(--radix-select-trigger-width)] max-h-72 overflow-hidden",
              "rounded-md border border-border bg-surface-elevated text-content-primary shadow-popover",
            )}
          >
            <SelectPrimitive.Viewport className="p-1">
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                  className={cn(
                    "relative flex w-full cursor-pointer select-none items-center rounded-sm py-2 pl-8 pr-3 text-sm outline-none",
                    "data-[highlighted]:bg-surface-subtle data-[highlighted]:text-content-primary",
                    "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
                  )}
                >
                  <span className="absolute left-2.5 flex h-3.5 w-3.5 items-center justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <Check
                        className="h-3.5 w-3.5 text-accent"
                        strokeWidth={2.25}
                        aria-hidden="true"
                      />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}
