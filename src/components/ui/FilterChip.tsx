import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface FilterChipProps {
  label: string;
  selected?: boolean;
  onToggle?: () => void;
  onRemove?: () => void;
  icon?: ReactNode;
  count?: number;
  className?: string;
}

export function FilterChip({
  label,
  selected = false,
  onToggle,
  onRemove,
  icon,
  count,
  className,
}: FilterChipProps) {
  if (onRemove) {
    return (
      <span
        className={cn(
          "inline-flex h-9 md:h-7 items-center gap-1 rounded-sm border border-accent/30 bg-accent-subtle pl-2.5 pr-1 text-xs font-medium text-accent",
          className,
        )}
      >
        {icon ? (
          <span className="inline-flex shrink-0" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span>{label}</span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label} filter`}
          className="inline-flex h-7 w-7 md:h-5 md:w-5 items-center justify-center rounded-sm hover:bg-accent/15 transition-colors"
        >
          <X className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        "inline-flex h-10 md:h-7 items-center gap-1.5 rounded-sm border px-2.5 text-xs font-medium whitespace-nowrap select-none",
        "transition-colors duration-150",
        selected
          ? "border-accent bg-accent-subtle text-accent"
          : "border-border-subtle bg-surface text-content-secondary hover:bg-surface-subtle hover:text-content-primary",
        className,
      )}
    >
      {icon ? (
        <span className="inline-flex shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{label}</span>
      {typeof count === "number" ? (
        <span className="tabular-nums text-[11px] opacity-75">{count}</span>
      ) : null}
    </button>
  );
}
