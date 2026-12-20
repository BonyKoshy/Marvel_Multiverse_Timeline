import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface PageHeaderProps {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 mb-6 border-b border-border-subtle",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {meta ? (
          <div className="text-meta text-content-muted">{meta}</div>
        ) : null}
        <h1 className="text-page-title text-content-primary">
          {title}
        </h1>
        {description ? (
          <p className="text-sm text-content-secondary">{description}</p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
