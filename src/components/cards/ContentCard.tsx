import { memo, useState } from "react";
import { Bookmark, ChevronRight, Globe, Star } from "lucide-react";
import { Badge, Checkbox, StatusBadge, type CheckboxState } from "@/components/ui";
import { getEffectiveReleaseStatus } from "@/domain/selectors";
import { cn } from "@/lib/cn";
import type { CatalogEntry } from "@/types/catalog";
import type { UserProgress, ViewMode, WatchStatus } from "@/types/progress";
import { FORMAT_VISUAL_META } from "./formatMeta";

export interface ContentCardProps {
  entry: CatalogEntry;
  progress?: UserProgress;
  isPinned?: boolean;
  viewMode?: ViewMode;
  showEra?: boolean;
  chronologyPosition?: number | null;
  onToggleWatch: (entry: CatalogEntry, nextCompleted: boolean) => void;
  onToggleFavorite: (entry: CatalogEntry) => void;
  onOpenDetail: (entryId: string) => void;
}

function getCheckboxState(status: WatchStatus): CheckboxState {
  if (status === "completed") return true;
  if (status === "in_progress") return "indeterminate";
  return false;
}

export const ContentCard = memo(function ContentCard({
  entry,
  progress,
  isPinned = false,
  viewMode = "list",
  showEra = true,
  chronologyPosition,
  onToggleWatch,
  onToggleFavorite,
  onOpenDetail,
}: ContentCardProps) {
  const [posterError, setPosterError] = useState(false);

  const status: WatchStatus = progress?.status ?? "not_started";
  const isCompleted = status === "completed";
  const isInProgress = status === "in_progress";
  const isFavorite = progress?.isFavorite === true;
  const rating = progress?.rating ?? null;
  const formatMeta = FORMAT_VISUAL_META[entry.type];
  const releaseStatus = getEffectiveReleaseStatus(entry);

  const handleCheckboxChange = (checked: boolean) => {
    onToggleWatch(entry, checked);
  };

  const statusBadge =
    isInProgress ? (
      <StatusBadge status="in_progress" />
    ) : releaseStatus === "confirmed_upcoming" ? (
      <StatusBadge
        status="upcoming"
        label={
          entry.releaseDate
            ? entry.verificationStatus === "announced"
              ? `Announced ${entry.releaseDate}`
              : `Releases ${entry.releaseDate}`
            : "Upcoming"
        }
      />
    ) : releaseStatus === "announced_tbd" ? (
      <StatusBadge
        status="announced"
        label={entry.releaseDate ? `Announced ${entry.releaseDate}` : "Date TBA"}
      />
    ) : releaseStatus === "speculative" ? (
      <StatusBadge status="speculative" />
    ) : null;

  const displayDate = entry.releaseYear
    ? `${entry.yearLabel} • Rel. ${entry.releaseYear}`
    : entry.yearLabel;

  if (viewMode === "list") {
    return (
      <article
        className={cn(
          "group flex items-center gap-3 rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 shadow-card",
          "transition-colors duration-150 hover:border-border hover:bg-surface-subtle/40",
        )}
      >
        <Checkbox
          checked={getCheckboxState(status)}
          onCheckedChange={handleCheckboxChange}
          aria-label={
            isCompleted
              ? `Mark ${entry.title} as unwatched`
              : `Mark ${entry.title} as watched`
          }
        />

        <button
          type="button"
          onClick={() => onOpenDetail(entry.id)}
          className="flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-sm"
        >
          <div className="flex items-center gap-2 flex-wrap">
            {chronologyPosition !== undefined ? (
              chronologyPosition !== null ? (
                <span
                  title={`Canonical chronological position #${chronologyPosition}`}
                  className="inline-flex items-center rounded bg-surface-subtle px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-content-secondary"
                >
                  #{chronologyPosition}
                </span>
              ) : (
                <Badge tone="neutral">Unclassified</Badge>
              )
            ) : entry.chronologyOrder === null ? (
              <Badge tone="neutral">Unclassified</Badge>
            ) : null}
            <h3
              className={cn(
                "text-card-title truncate max-w-full",
                isCompleted
                  ? "line-through text-content-disabled"
                  : "text-content-primary",
              )}
            >
              {entry.title}
            </h3>
            {statusBadge}
            {isPinned ? (
              <span
                title="Pinned in Up Next queue"
                className="inline-flex items-center text-accent"
              >
                <Bookmark className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </span>
            ) : null}
            {rating !== null ? (
              <span
                aria-label={`Rated ${rating} out of 5 stars`}
                className="tabular-nums text-[11px] font-medium text-amber-600 dark:text-amber-400"
              >
                ★ {rating}
              </span>
            ) : null}
          </div>

          <div className="mt-1 flex items-center gap-1.5 flex-wrap text-meta text-content-secondary">
            <span className="tabular-nums font-medium text-content-primary/80">
              {displayDate}
            </span>
            <span aria-hidden="true" className="text-content-muted">
              ·
            </span>
            <Badge tone={formatMeta.tone} icon={formatMeta.renderIcon()}>
              {entry.type}
            </Badge>
            <Badge
              tone="neutral"
              icon={<Globe className="h-3 w-3" strokeWidth={1.75} />}
            >
              {entry.universe}
            </Badge>
            {showEra ? (
              <span className="hidden sm:inline text-xs text-content-muted">
                {entry.eraLabel}
              </span>
            ) : null}
            {progress?.unitProgressNote ? (
              <span className="text-xs text-status-progressText font-medium">
                {progress.unitProgressNote}
              </span>
            ) : null}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(entry)}
            aria-label={
              isFavorite
                ? `Remove ${entry.title} from favorites`
                : `Add ${entry.title} to favorites`
            }
            aria-pressed={isFavorite}
            className={cn(
              "inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-md transition-colors",
              isFavorite
                ? "text-amber-500 hover:bg-amber-500/10"
                : "text-content-muted hover:bg-surface-subtle hover:text-content-primary",
            )}
          >
            <Star
              className={cn("h-4 w-4", isFavorite && "fill-current")}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onOpenDetail(entry.id)}
            aria-label={`View details for ${entry.title}`}
            className="inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-md text-content-muted hover:bg-surface-subtle hover:text-content-primary transition-colors"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </article>
    );
  }

  const showPosterSlot = viewMode === "detailed";

  return (
    <article
      className={cn(
        "group flex flex-col justify-between rounded-lg border border-border-subtle bg-surface p-4 shadow-card",
        "transition-colors duration-150 hover:border-border hover:bg-surface-subtle/30",
      )}
    >
      <div className="space-y-3">
        {showPosterSlot ? (
          <button
            type="button"
            onClick={() => onOpenDetail(entry.id)}
            aria-label={`Open details for ${entry.title}`}
            className="block w-full aspect-[16/9] overflow-hidden rounded-md border border-border-subtle bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            {entry.posterUrl && !posterError ? (
              <img
                src={entry.posterUrl}
                alt={entry.title}
                loading="lazy"
                decoding="async"
                onError={() => setPosterError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-content-muted">
                {formatMeta.renderIcon("h-6 w-6")}
                <span className="text-[11px] font-medium">{entry.type}</span>
              </div>
            )}
          </button>
        ) : null}

        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenDetail(entry.id)}
            className="flex-1 min-w-0 text-left space-y-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <div className="flex items-center gap-1.5 flex-wrap text-meta">
              <span className="tabular-nums font-medium text-content-secondary">
                {displayDate}
              </span>
              {statusBadge}
            </div>
            <h3
              className={cn(
                "text-card-title leading-snug line-clamp-2",
                isCompleted
                  ? "line-through text-content-disabled"
                  : "text-content-primary",
              )}
            >
              {entry.title}
            </h3>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(entry)}
            aria-label={
              isFavorite
                ? `Remove ${entry.title} from favorites`
                : `Add ${entry.title} to favorites`
            }
            aria-pressed={isFavorite}
            className={cn(
              "inline-flex h-11 w-11 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-md transition-colors",
              isFavorite
                ? "text-amber-500 hover:bg-amber-500/10"
                : "text-content-muted hover:bg-surface-subtle hover:text-content-primary",
            )}
          >
            <Star
              className={cn("h-4 w-4", isFavorite && "fill-current")}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge tone={formatMeta.tone} icon={formatMeta.renderIcon()}>
            {entry.type}
          </Badge>
          <Badge
            tone="neutral"
            icon={<Globe className="h-3 w-3" strokeWidth={1.75} />}
          >
            {entry.universe}
          </Badge>
          {showEra ? <Badge tone="neutral">{entry.eraLabel}</Badge> : null}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-border-subtle flex items-center justify-between gap-2">
        <Checkbox
          checked={getCheckboxState(status)}
          onCheckedChange={handleCheckboxChange}
          label={isCompleted ? "Watched" : isInProgress ? "In Progress" : "Watch"}
        />

        <div className="flex items-center gap-2">
          {rating !== null ? (
            <span
              aria-label={`Rated ${rating} out of 5 stars`}
              className="tabular-nums text-xs font-medium text-amber-600 dark:text-amber-400"
            >
              ★ {rating}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => onOpenDetail(entry.id)}
            className="inline-flex min-h-[44px] px-2 md:min-h-0 md:px-0 items-center text-xs font-medium text-content-secondary hover:text-accent transition-colors rounded-sm"
          >
            Details
          </button>
        </div>
      </div>
    </article>
  );
});
