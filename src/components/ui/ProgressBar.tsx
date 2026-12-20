import { cn } from "@/lib/cn";

export interface ProgressBarProps {
  value: number;
  max?: number;
  size?: "sm" | "md" | "lg";
  label?: string;
  ariaLabel?: string;
  showValue?: boolean;
  tone?: "accent" | "complete";
  className?: string;
}

const sizeClasses = {
  sm: "h-1.5",
  md: "h-2",
  lg: "h-2.5",
};

export function ProgressBar({
  value,
  max = 100,
  size = "md",
  label,
  ariaLabel,
  showValue = false,
  tone = "accent",
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const resolvedTone = pct === 100 ? "complete" : tone;

  return (
    <div className={cn("w-full space-y-1.5", className)}>
      {label || showValue ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? (
            <span className="text-content-secondary font-medium truncate">
              {label}
            </span>
          ) : (
            <span />
          )}
          {showValue ? (
            <span className="tabular-nums font-semibold text-content-primary shrink-0">
              {pct}%
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={ariaLabel ?? label ?? "Completion progress"}
        className={cn(
          "w-full overflow-hidden rounded-full bg-surface-subtle",
          sizeClasses[size],
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-200 ease-out",
            resolvedTone === "complete"
              ? "bg-status-completeText"
              : "bg-accent",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
