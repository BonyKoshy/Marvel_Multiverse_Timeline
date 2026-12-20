import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-md bg-surface-subtle",
        className,
      )}
      {...props}
    />
  );
}

export function SkeletonRow() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-3.5 py-3"
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <Skeleton className="h-5 w-5 rounded-sm shrink-0" />
        <div className="space-y-2 flex-1 min-w-0">
          <Skeleton className="h-4 w-48 max-w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-3.5 w-14" />
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 w-16" />
          </div>
        </div>
      </div>
      <Skeleton className="h-6 w-6 rounded-md shrink-0" />
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="rounded-lg border border-border-subtle bg-surface p-4 space-y-3"
    >
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-6 w-20" />
      <Skeleton className="h-2 w-full rounded-full" />
    </div>
  );
}
