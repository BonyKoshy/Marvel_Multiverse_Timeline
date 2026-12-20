import { useCallback, useEffect, useMemo } from "react";
import { CheckCircle2, PlayCircle, SearchX, Star } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { ContentCard } from "@/components/cards/ContentCard";
import { CatalogToolbar } from "@/components/filters/CatalogToolbar";
import {
  Button,
  EmptyState,
  PageHeader,
  SkeletonRow,
  showActionToast,
} from "@/components/ui";
import { ERA_BY_ID } from "@/data/eras";
import {
  filterCatalogEntries,
  sortCatalogEntries,
  type StatusFilter,
} from "@/domain/selectors";
import { cn } from "@/lib/cn";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";
import type {
  CatalogEntry,
  EraId,
  MediaFormat,
  ReleaseMediumType,
  ReleaseStatus,
} from "@/types/catalog";

export function WatchlistPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const openDetail = useUiStore((s) => s.openDetail);
  const {
    catalog,
    progressMap,
    queue,
    preferences,
    isLoading,
    completedCount,
    inProgressCount,
    totalCount,
    setEntryStatus,
    toggleEntryFavorite,
  } = useCatalogData();

  const {
    search,
    status,
    eraId,
    universe,
    selectedTypes,
    decade,
    favoritesOnly,
    releaseStatus,
    releaseYearFilter,
    releaseMedium,
    chronologyStatus,
    phase,
    saga,
    sortBy,
    viewMode,
    setStatus,
    applyPreset,
    resetFilters,
  } = useFilterStore();

  // Apply URL query parameters whenever navigation links pass explicit filters.
  useEffect(() => {
    const paramStatus = searchParams.get("status") as StatusFilter | null;
    const paramEra = searchParams.get("era") as EraId | null;
    const paramUniverse = searchParams.get("universe");
    const paramType = searchParams.get("type");
    const paramQuery = searchParams.get("q");
    const paramFav = searchParams.get("favorites");
    const paramReleaseStatus = searchParams.get("releaseStatus") as ReleaseStatus | null;
    const paramReleaseYear = searchParams.get("releaseYear");
    const paramReleaseMedium = searchParams.get("releaseMedium") as ReleaseMediumType | null;
    const paramDecade = searchParams.get("decade");

    if (
      paramStatus ||
      paramEra ||
      paramUniverse ||
      paramType ||
      paramQuery ||
      paramFav ||
      paramReleaseStatus ||
      paramReleaseYear ||
      paramReleaseMedium ||
      paramDecade
    ) {
      applyPreset({
        ...(paramStatus ? { status: paramStatus } : {}),
        ...(paramEra && ERA_BY_ID.has(paramEra) ? { eraId: paramEra } : {}),
        ...(paramUniverse ? { universe: paramUniverse } : {}),
        ...(paramType
          ? { selectedTypes: paramType.split(",") as MediaFormat[] }
          : {}),
        ...(paramQuery ? { search: paramQuery } : {}),
        ...(paramFav === "1" ? { favoritesOnly: true } : {}),
        ...(paramReleaseStatus ? { releaseStatus: paramReleaseStatus } : {}),
        ...(paramReleaseYear ? { releaseYearFilter: paramReleaseYear } : {}),
        ...(paramReleaseMedium ? { releaseMedium: paramReleaseMedium } : {}),
        ...(paramDecade ? { decade: paramDecade } : {}),
      });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, applyPreset]);

  const pinnedIds = useMemo(() => new Set(queue.map((q) => q.entryId)), [queue]);
  const favoriteCount = useMemo(() => {
    let total = 0;
    for (const p of progressMap.values()) {
      if (p.isFavorite) total++;
    }
    return total;
  }, [progressMap]);

  const hasReleaseMetadata = useMemo(
    () => catalog.some((e) => e.releaseDate !== null || e.releaseYear !== null),
    [catalog],
  );

  const filteredEntries = useMemo(() => {
    const filtered = filterCatalogEntries(
      catalog,
      progressMap,
      {
        search,
        status,
        eraId,
        universe,
        selectedTypes,
        decade,
        favoritesOnly,
        releaseStatus,
        releaseYearFilter,
        releaseMedium,
        chronologyStatus,
        phase,
        saga,
      },
      { showSpeculativeEntries: preferences.showSpeculativeEntries },
    );
    return sortCatalogEntries(filtered, progressMap, sortBy);
  }, [
    catalog,
    progressMap,
    search,
    status,
    eraId,
    universe,
    selectedTypes,
    decade,
    favoritesOnly,
    releaseStatus,
    releaseYearFilter,
    releaseMedium,
    chronologyStatus,
    phase,
    saga,
    sortBy,
    preferences.showSpeculativeEntries,
  ]);

  const handleToggleWatch = useCallback(
    async (entry: CatalogEntry, nextCompleted: boolean) => {
      const prev = progressMap.get(entry.id)?.status ?? "not_started";
      const ok = await setEntryStatus(
        entry.id,
        nextCompleted ? "completed" : "not_started",
      );
      if (!ok) return;
      showActionToast({
        message: nextCompleted
          ? `Marked ${entry.title} as watched`
          : `Marked ${entry.title} as unwatched`,
        onUndo: () => {
          void setEntryStatus(entry.id, prev);
        },
      });
    },
    [progressMap, setEntryStatus],
  );

  const handleToggleFavorite = useCallback(
    (entry: CatalogEntry) => {
      void toggleEntryFavorite(entry.id);
    },
    [toggleEntryFavorite],
  );

  const unwatchedCount = Math.max(0, totalCount - completedCount - inProgressCount);

  const statusTabs: { value: StatusFilter; label: string; count: number }[] = [
    { value: "all", label: "All", count: totalCount },
    { value: "not_started", label: "Unwatched", count: unwatchedCount },
    { value: "in_progress", label: "In Progress", count: inProgressCount },
    { value: "completed", label: "Watched", count: completedCount },
  ];

  const renderEmptyState = () => {
    if (favoritesOnly && favoriteCount === 0 && !search.trim()) {
      return (
        <EmptyState
          icon={<Star className="h-5 w-5" strokeWidth={1.75} />}
          title="No favorite entries yet"
          description="Tap the star button on any title to keep your favorites easy to find."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Show All Entries
            </Button>
          }
        />
      );
    }

    if (status === "in_progress" && inProgressCount === 0) {
      return (
        <EmptyState
          icon={<PlayCircle className="h-5 w-5" strokeWidth={1.75} />}
          title="No entries in progress"
          description="Open any series or multi-part entry to mark it as In Progress."
          action={
            <Button variant="secondary" size="sm" onClick={() => setStatus("all")}>
              Browse All Entries
            </Button>
          }
        />
      );
    }

    if (status === "completed" && completedCount === 0) {
      return (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />}
          title="No watched entries yet"
          description="Check off your first film, series, or comic to start tracking progress."
          action={
            <Button variant="secondary" size="sm" onClick={() => setStatus("all")}>
              View Unwatched
            </Button>
          }
        />
      );
    }

    return (
      <EmptyState
        icon={<SearchX className="h-5 w-5" strokeWidth={1.75} />}
        title="No matching Marvel entries"
        description="Try clearing your search query or adjusting your active filters."
        action={
          <Button variant="secondary" size="sm" onClick={resetFilters}>
            Reset All Filters
          </Button>
        }
      />
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Watchlist"
        description={`Browse, filter, and track all ${totalCount} canonical Marvel entries.`}
      />

      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="Filter by watch status"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-border-subtle"
      >
        {statusTabs.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatus(tab.value)}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors",
                active
                  ? "bg-surface-subtle text-content-primary"
                  : "text-content-secondary hover:bg-surface-subtle/60 hover:text-content-primary",
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "tabular-nums rounded-sm px-1.5 py-0.5 text-[11px]",
                  active
                    ? "bg-accent text-accent-foreground"
                    : "bg-surface-subtle text-content-muted",
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Filters, Sort & View Controls */}
      <CatalogToolbar
        filteredEntries={filteredEntries}
        hasReleaseMetadata={hasReleaseMetadata}
      />

      {/* Content Stream / Grid */}
      {isLoading ? (
        <div className="space-y-2.5">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : filteredEntries.length === 0 ? (
        renderEmptyState()
      ) : viewMode === "list" ? (
        <div className="space-y-2">
          {filteredEntries.map((entry) => (
            <ContentCard
              key={entry.id}
              entry={entry}
              progress={progressMap.get(entry.id)}
              isPinned={pinnedIds.has(entry.id)}
              viewMode="list"
              onToggleWatch={handleToggleWatch}
              onToggleFavorite={handleToggleFavorite}
              onOpenDetail={openDetail}
            />
          ))}
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-3.5",
            viewMode === "compact"
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
          )}
        >
          {filteredEntries.map((entry) => (
            <ContentCard
              key={entry.id}
              entry={entry}
              progress={progressMap.get(entry.id)}
              isPinned={pinnedIds.has(entry.id)}
              viewMode={viewMode}
              onToggleWatch={handleToggleWatch}
              onToggleFavorite={handleToggleFavorite}
              onOpenDetail={openDetail}
            />
          ))}
        </div>
      )}
    </div>
  );
}
