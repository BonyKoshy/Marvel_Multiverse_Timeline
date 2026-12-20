import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface/50 px-6 py-12 text-center",
        className,
      )}
    >
      <div
        className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle text-content-muted"
        aria-hidden="true"
      >
        {icon}
      </div>
      <h3 className="text-section-title text-content-primary mb-1">{title}</h3>
      <p className="max-w-sm text-sm text-content-secondary">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
