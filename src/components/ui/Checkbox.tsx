import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check, Minus } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/cn";

export type CheckboxState = boolean | "indeterminate";

export interface CheckboxProps {
  checked: CheckboxState;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  "aria-label": ariaLabel,
  disabled = false,
  className,
}: CheckboxProps) {
  const id = useId();
  const isCompleted = checked === true;
  const isIndeterminate = checked === "indeterminate";

  const control = (
    <span className="inline-flex h-11 w-11 md:h-10 md:w-10 -m-2.5 items-center justify-center shrink-0">
      <CheckboxPrimitive.Root
        id={id}
        checked={checked}
        disabled={disabled}
        aria-label={!label ? ariaLabel : undefined}
        onCheckedChange={(val) => onCheckedChange(val === true)}
        className={cn(
          "peer flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border-[1.5px] transition-colors duration-150",
          "disabled:cursor-not-allowed disabled:opacity-50",
          isCompleted
            ? "border-status-completeText bg-status-completeText text-white"
            : isIndeterminate
              ? "border-status-progressText bg-status-progressBg text-status-progressText"
              : "border-border bg-surface hover:border-accent",
        )}
      >
        <CheckboxPrimitive.Indicator className="flex items-center justify-center">
          {isIndeterminate ? (
            <Minus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          )}
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
    </span>
  );

  if (!label) {
    return <div className={cn("inline-flex items-center", className)}>{control}</div>;
  }

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      {control}
      <label
        htmlFor={id}
        className={cn(
          "text-sm text-content-primary select-none cursor-pointer",
          disabled && "opacity-50 cursor-not-allowed",
        )}
      >
        {label}
      </label>
    </div>
  );
}
