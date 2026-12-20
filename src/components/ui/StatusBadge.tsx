import type { ReactNode } from "react";
import { Calendar, CheckCircle2, Circle, Clock, HelpCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import type { SemanticStatus } from "@/types/ui";

export interface StatusBadgeProps {
  status: SemanticStatus;
  label?: string;
  className?: string;
}

const statusConfig: Record<
  SemanticStatus,
  { defaultLabel: string; classes: string; icon: ReactNode }
> = {
  completed: {
    defaultLabel: "Completed",
    classes:
      "bg-status-completeBg text-status-completeText border-status-completeBorder",
    icon: <CheckCircle2 className="h-3 w-3" strokeWidth={2} />,
  },
  in_progress: {
    defaultLabel: "In Progress",
    classes:
      "bg-status-progressBg text-status-progressText border-status-progressBorder",
    icon: <Clock className="h-3 w-3" strokeWidth={2} />,
  },
  not_started: {
    defaultLabel: "Not Started",
    classes:
      "bg-surface-subtle text-content-secondary border-border-subtle",
    icon: <Circle className="h-3 w-3" strokeWidth={2} />,
  },
  upcoming: {
    defaultLabel: "Upcoming",
    classes:
      "bg-status-upcomingBg text-status-upcomingText border-status-upcomingBorder",
    icon: <Calendar className="h-3 w-3" strokeWidth={2} />,
  },
  announced: {
    defaultLabel: "Announced",
    classes:
      "bg-status-announcedBg text-status-announcedText border-status-announcedBorder",
    icon: <Calendar className="h-3 w-3" strokeWidth={2} />,
  },
  speculative: {
    defaultLabel: "Unconfirmed",
    classes:
      "bg-status-announcedBg text-content-muted border-dashed border-border",
    icon: <HelpCircle className="h-3 w-3" strokeWidth={2} />,
  },
};

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const cfg = statusConfig[status];
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-sm border px-2 text-[11px] font-medium whitespace-nowrap",
        cfg.classes,
        className,
      )}
    >
      <span className="inline-flex shrink-0" aria-hidden="true">
        {cfg.icon}
      </span>
      {label ?? cfg.defaultLabel}
    </span>
  );
}
