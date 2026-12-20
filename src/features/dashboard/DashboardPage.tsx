import { useMemo } from "react";
import {
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  PlayCircle,
  Star,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { ContentCard } from "@/components/cards/ContentCard";
import { FORMAT_VISUAL_META } from "@/components/cards/formatMeta";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  ProgressBar,
  SkeletonCard,
  SkeletonRow,
  showActionToast,
} from "@/components/ui";
import { calculateDashboardStats } from "@/domain/selectors";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";
import type { CatalogEntry } from "@/types/catalog";

function formatShortDate(iso: string | null): string {
  if (!iso) return "Undated";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Undated";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function DashboardPage() {
  const navigate = useNavigate();
  const openDetail = useUiStore((s) => s.openDetail);
  const applyPreset = useFilterStore((s) => s.applyPreset);

  const {
    catalog,
    progressMap,
    queue,
    preferences,
    isLoading,
    setEntryStatus,
    toggleEntryFavorite,
    unpinFromQueue,
  } = useCatalogData();

  const stats = useMemo(
    () =>
      calculateDashboardStats(catalog, progressMap, queue, {
        showSpeculativeEntries: preferences.showSpeculativeEntries,
      }),
    [catalog, progressMap, queue, preferences.showSpeculativeEntries],
  );

  const pinnedIds = useMemo(() => new Set(queue.map((q) => q.entryId)), [queue]);

  const handleToggleWatch = async (
    entry: CatalogEntry,
    nextCompleted: boolean,
  ) => {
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
  };

  const handleNavigateFiltered = (
    preset: Parameters<typeof applyPreset>[0],
    route: string = "/watchlist",
  ) => {
    applyPreset(preset);
    navigate(route);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Your Marvel Watchlist"
          description="Loading your viewing progress..."
        />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="space-y-2.5">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome / Primary Header */}
      <PageHeader
        title="Your Marvel Watchlist"
        description={
          stats.completedCount === 0
            ? `Track your journey across all ${stats.totalCount} canonical Marvel entries.`
            : `${stats.completedCount} of ${stats.totalCount} entries watched (${stats.completionPercentage}% complete).`
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Compass className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => navigate("/explore")}
            >
              Explore Canon
            </Button>
            <Button
              variant="primary"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => handleNavigateFiltered({ status: "all" }, "/watchlist")}
            >
              Open Watchlist
            </Button>
          </>
        }
      />

      {/* Progress Overview KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardContent className="space-y-2">
            <p className="text-label text-content-muted">Total Catalog</p>
            <p className="text-display tabular-nums text-content-primary">
              {stats.totalCount}
            </p>
            <ProgressBar
              size="sm"
              value={stats.completedCount}
              max={stats.totalCount}
              label="Progress"
              showValue
            />
          </CardContent>
        </Card>

        <Card
          interactive
          className="cursor-pointer"
          onClick={() => handleNavigateFiltered({ status: "completed" })}
        >
          <CardContent className="space-y-1">
            <p className="text-label text-content-muted">Watched</p>
            <p className="text-display tabular-nums text-status-completeText">
              {stats.completedCount}
            </p>
            <p className="text-xs text-content-secondary">
              {stats.favoriteCount} favorited
            </p>
          </CardContent>
        </Card>

        <Card
          interactive
          className="cursor-pointer"
          onClick={() => handleNavigateFiltered({ status: "not_started" })}
        >
          <CardContent className="space-y-1">
            <p className="text-label text-content-muted">Remaining</p>
            <p className="text-display tabular-nums text-content-primary">
              {stats.unwatchedCount}
            </p>
            <p className="text-xs text-content-secondary">Ready to watch</p>
          </CardContent>
        </Card>

        <Card
          interactive
          className="cursor-pointer"
          onClick={() => handleNavigateFiltered({ status: "in_progress" })}
        >
          <CardContent className="space-y-1">
            <p className="text-label text-content-muted">In Progress</p>
            <p className="text-display tabular-nums text-status-progressText">
              {stats.inProgressCount}
            </p>
            <p className="text-xs text-content-secondary">Active series &amp; arcs</p>
          </CardContent>
        </Card>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Main Column: Continue Watching + Chronological Up Next */}
        <div className="lg:col-span-2 space-y-6">
          {/* Continue Watching */}
          <section className="space-y-3" aria-labelledby="continue-watching-heading">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="continue-watching-heading"
                className="text-section-title text-content-primary"
              >
                Continue Watching
              </h2>
              {stats.inProgressCount > 0 ? (
                <button
                  type="button"
                  onClick={() => handleNavigateFiltered({ status: "in_progress" })}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  View all ({stats.inProgressCount})
                </button>
              ) : null}
            </div>

            {stats.continueWatching.length > 0 ? (
              <div className="space-y-2">
                {stats.continueWatching.slice(0, 4).map(({ entry, progress }) => (
                  <ContentCard
                    key={entry.id}
                    entry={entry}
                    progress={progress}
                    isPinned={pinnedIds.has(entry.id)}
                    viewMode="list"
                    onToggleWatch={(e, next) => void handleToggleWatch(e, next)}
                    onToggleFavorite={(e) => void toggleEntryFavorite(e.id)}
                    onOpenDetail={openDetail}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<PlayCircle className="h-5 w-5" strokeWidth={1.75} />}
                title="Nothing currently in progress"
                description="Mark any series or multi-part entry as In Progress from its detail drawer to resume here."
                className="py-8"
              />
            )}
          </section>

          {/* Pinned Up Next Queue (if any) */}
          {stats.pinnedQueue.length > 0 ? (
            <section className="space-y-3" aria-labelledby="pinned-queue-heading">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="pinned-queue-heading"
                  className="text-section-title text-content-primary flex items-center gap-1.5"
                >
                  <Bookmark className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>Pinned Queue ({stats.pinnedQueue.length})</span>
                </h2>
              </div>

              <div className="space-y-2">
                {stats.pinnedQueue.map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    <ContentCard
                      entry={entry}
                      progress={progressMap.get(entry.id)}
                      isPinned
                      viewMode="list"
                      onToggleWatch={(e, next) => void handleToggleWatch(e, next)}
                      onToggleFavorite={(e) => void toggleEntryFavorite(e.id)}
                      onOpenDetail={openDetail}
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void unpinFromQueue(entry.id)}
                        className="text-[11px] text-content-muted hover:text-content-primary px-1"
                      >
                        Unpin from queue
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Chronological Up Next */}
          <section className="space-y-3" aria-labelledby="up-next-heading">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="up-next-heading"
                className="text-section-title text-content-primary"
              >
                Up Next in Chronological Order
              </h2>
              <button
                type="button"
                onClick={() => navigate("/timeline")}
                className="text-xs font-medium text-accent hover:underline"
              >
                Full Timeline →
              </button>
            </div>

            {stats.upNext.length > 0 ? (
              <div className="space-y-2">
                {stats.upNext.map((entry) => (
                  <ContentCard
                    key={entry.id}
                    entry={entry}
                    progress={progressMap.get(entry.id)}
                    isPinned={pinnedIds.has(entry.id)}
                    viewMode="list"
                    onToggleWatch={(e, next) => void handleToggleWatch(e, next)}
                    onToggleFavorite={(e) => void toggleEntryFavorite(e.id)}
                    onOpenDetail={openDetail}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />}
                title="All entries watched"
                description="You have completed every available entry in the catalog."
                className="py-8"
              />
            )}
          </section>
        </div>

        {/* Side Column: Recently Watched + Quick Discovery */}
        <div className="space-y-6">
          {/* Recently Watched */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Recently Watched</CardTitle>
                {stats.completedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigateFiltered({
                        status: "completed",
                        sortBy: "watched-recent",
                      })
                    }
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    View all
                  </button>
                ) : null}
              </div>
              <CardDescription>
                {stats.undatedCompletedCount > 0 && stats.recentlyWatched.length === 0
                  ? `${stats.undatedCompletedCount} migrated entries have no recorded watch date.`
                  : "Latest entries with recorded watch dates."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.recentlyWatched.length > 0 ? (
                <ul className="divide-y divide-border-subtle">
                  {stats.recentlyWatched.map(({ entry, progress }) => {
                    const meta = FORMAT_VISUAL_META[entry.type];
                    return (
                      <li key={entry.id} className="py-2.5 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => openDetail(entry.id)}
                          className="w-full text-left flex items-start justify-between gap-2 group"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-medium text-content-primary truncate group-hover:text-accent transition-colors">
                              {entry.title}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <Badge tone={meta.tone} icon={meta.renderIcon()}>
                                {entry.type}
                              </Badge>
                              <span className="text-[11px] text-content-muted tabular-nums">
                                {formatShortDate(progress.completedAt)}
                              </span>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="flex items-center gap-2.5 py-2 text-xs text-content-muted">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {stats.completedCount > 0
                      ? "Newly watched entries will appear here with timestamps."
                      : "Complete any title to track your viewing history."}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Discovery & Releases */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Discovery</CardTitle>
              <CardDescription>Jump directly to curated catalog slices</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-between"
                onClick={() => handleNavigateFiltered({ status: "not_started" })}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                <span>Browse Unwatched ({stats.unwatchedCount})</span>
              </Button>

              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-between"
                leftIcon={<Star className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => handleNavigateFiltered({ favoritesOnly: true })}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                <span>Favorites ({stats.favoriteCount})</span>
              </Button>

              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-between"
                onClick={() => handleNavigateFiltered({ selectedTypes: ["Film"] })}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                <span>Feature Films</span>
              </Button>

              <div className="pt-2 border-t border-border-subtle">
                <div className="flex items-start gap-2 text-xs text-content-muted">
                  <Calendar className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                  {stats.upcomingEntries.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleNavigateFiltered({
                          releaseStatus: "upcoming",
                          sortBy: "release-asc",
                        })
                      }
                      className="text-left hover:text-accent transition-colors"
                    >
                      {stats.upcomingEntries.length} announced{" "}
                      {stats.upcomingEntries.length === 1 ? "release" : "releases"} tracked{" "}
                      <span className="whitespace-nowrap">
                        ({(() => {
                          const years = stats.upcomingEntries
                            .map((e) => e.releaseYear)
                            .filter((y): y is number => y !== null);
                          if (years.length === 0) return "TBD";
                          const min = Math.min(...years);
                          const max = Math.max(...years);
                          return min === max ? `${min}` : `${min}–${max}`;
                        })()})&nbsp;→
                      </span>
                    </button>
                  ) : (
                    <span>
                      Real-world release dates and upcoming announcements are not yet
                      populated in the local catalog.
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Era Progress Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Progress by Era</CardTitle>
              <CardDescription>
                Select any era to filter your watchlist
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/timeline")}
            >
              Timeline View
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.eraSummaries.map((item) => (
              <button
                key={item.era.id}
                type="button"
                onClick={() => handleNavigateFiltered({ eraId: item.era.id })}
                className="rounded-md border border-border-subtle bg-surface-subtle/40 p-3 text-left transition-colors hover:border-border hover:bg-surface-subtle"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-content-primary truncate">
                    {item.era.label}
                  </span>
                  <span className="tabular-nums text-xs text-content-muted shrink-0">
                    {item.completed} / {item.total}
                  </span>
                </div>
                <ProgressBar
                  size="sm"
                  value={item.completed}
                  max={item.total}
                  ariaLabel={`${item.era.label} completion`}
                />
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
