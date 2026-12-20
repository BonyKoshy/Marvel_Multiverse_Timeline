import { useCallback, useMemo, useState } from "react";
import {
  ArrowDownUp,
  Calendar,
  ChevronDown,
  ChevronRight,
  GitCommitVertical,
  HelpCircle,
  SearchX,
} from "lucide-react";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { ContentCard } from "@/components/cards/ContentCard";
import { CatalogToolbar } from "@/components/filters/CatalogToolbar";
import {
  Button,
  EmptyState,
  PageHeader,
  ProgressBar,
  Select,
  SkeletonRow,
  showActionToast,
} from "@/components/ui";
import {
  filterCatalogEntries,
  getChronologicalPositionMap,
  getUnclassifiedChronologyEntries,
  groupEntriesByEra,
  groupEntriesByReleaseYear,
  isChronologicallyClassified,
} from "@/domain/selectors";
import { cn } from "@/lib/cn";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";
import type { CatalogEntry } from "@/types/catalog";

export function TimelinePage() {
  const openDetail = useUiStore((s) => s.openDetail);
  const {
    catalog,
    progressMap,
    queue,
    preferences,
    isLoading,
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
    timelineMode,
    timelineAscending,
    setTimelineMode,
    setTimelineAscending,
    resetFilters,
  } = useFilterStore();

  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    new Set(),
  );

  const pinnedIds = useMemo(() => new Set(queue.map((q) => q.entryId)), [queue]);

  const positionMap = useMemo(
    () => getChronologicalPositionMap(catalog),
    [catalog],
  );

  const hasReleaseMetadata = useMemo(
    () => catalog.some((e) => e.releaseDate !== null || e.releaseYear !== null),
    [catalog],
  );

  const filteredEntries = useMemo(
    () =>
      filterCatalogEntries(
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
      ),
    [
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
      preferences.showSpeculativeEntries,
    ],
  );

  const eraGroups = useMemo(
    () =>
      timelineMode === "chronology"
        ? groupEntriesByEra(filteredEntries, catalog, progressMap, timelineAscending)
        : [],
    [timelineMode, filteredEntries, catalog, progressMap, timelineAscending],
  );

  const unclassifiedEntries = useMemo(
    () =>
      timelineMode === "chronology"
        ? getUnclassifiedChronologyEntries(filteredEntries)
        : [],
    [timelineMode, filteredEntries],
  );

  const releaseGroups = useMemo(
    () =>
      timelineMode === "release"
        ? groupEntriesByReleaseYear(
            filteredEntries,
            catalog,
            progressMap,
            timelineAscending,
          )
        : [],
    [timelineMode, filteredEntries, catalog, progressMap, timelineAscending],
  );

  const sectionIds = useMemo(() => {
    if (timelineMode === "chronology") {
      const ids = eraGroups.map((g) => g.era.id as string);
      if (unclassifiedEntries.length > 0) ids.push("unclassified");
      return ids;
    }
    return releaseGroups.map((g) => `year-${g.key}`);
  }, [timelineMode, eraGroups, unclassifiedEntries.length, releaseGroups]);

  const jumpOptions = useMemo(() => {
    if (timelineMode === "chronology") {
      const opts: { value: string; label: string }[] = eraGroups.map((g) => ({
        value: g.era.id,
        label: `${g.era.label} (${g.entries.length})`,
      }));
      if (unclassifiedEntries.length > 0) {
        opts.push({
          value: "unclassified",
          label: `Unclassified Placement (${unclassifiedEntries.length})`,
        });
      }
      return [{ value: "all", label: "Jump to Era..." }, ...opts];
    }
    return [
      { value: "all", label: "Jump to Release Year..." },
      ...releaseGroups.map((g) => ({
        value: `year-${g.key}`,
        label: `${g.label} (${g.entries.length})`,
      })),
    ];
  }, [timelineMode, eraGroups, unclassifiedEntries.length, releaseGroups]);

  const toggleSectionCollapse = (sectionKey: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionKey)) next.delete(sectionKey);
      else next.add(sectionKey);
      return next;
    });
  };

  const handleJumpToSection = (sectionKey: string) => {
    if (sectionKey === "all") return;
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      next.delete(sectionKey);
      return next;
    });
    const target = document.getElementById(`timeline-section-${sectionKey}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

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

  const allCollapsed =
    sectionIds.length > 0 && sectionIds.every((id) => collapsedSections.has(id));

  const renderTimelineEntries = (
    entries: readonly CatalogEntry[],
    showEraOnCards: boolean,
  ) => (
    <div className="relative pl-5 md:pl-7 space-y-2.5 before:absolute before:left-2 md:before:left-3 before:top-2 before:bottom-2 before:w-px before:bg-border-subtle">
      {entries.map((entry) => {
        const entryStatus = progressMap.get(entry.id)?.status ?? "not_started";
        const classified = isChronologicallyClassified(entry);
        const pos = positionMap.get(entry.id) ?? null;

        return (
          <div key={entry.id} className="relative">
            <span
              aria-hidden="true"
              className={cn(
                "absolute -left-[17px] md:-left-[21px] top-5 h-2.5 w-2.5 rounded-full border-2",
                entryStatus === "completed"
                  ? "border-status-completeText bg-status-completeText"
                  : entryStatus === "in_progress"
                    ? "border-status-progressText bg-status-progressBg"
                    : !classified
                      ? "border-dashed border-status-announcedText bg-canvas"
                      : "border-border-strong bg-canvas",
              )}
            />
            <ContentCard
              entry={entry}
              progress={progressMap.get(entry.id)}
              isPinned={pinnedIds.has(entry.id)}
              viewMode="list"
              showEra={showEraOnCards}
              chronologyPosition={pos}
              onToggleWatch={handleToggleWatch}
              onToggleFavorite={handleToggleFavorite}
              onOpenDetail={openDetail}
            />
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Timeline & Viewing Order"
        description={
          timelineMode === "chronology"
            ? "Canonical MCU story chronology across 9 non-splitting eras — kept independent from real-world release dates."
            : "Original real-world release timeline grouped by release year — kept independent from in-universe story chronology."
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {/* Independent Ordering Mode Switcher */}
            <div
              role="group"
              aria-label="Timeline ordering system"
              className="inline-flex rounded-md border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={timelineMode === "chronology"}
                onClick={() => setTimelineMode("chronology")}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors",
                  timelineMode === "chronology"
                    ? "bg-surface-subtle text-accent"
                    : "text-content-secondary hover:text-content-primary",
                )}
              >
                <GitCommitVertical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Story Chronology</span>
              </button>
              <button
                type="button"
                aria-pressed={timelineMode === "release"}
                onClick={() => setTimelineMode("release")}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors",
                  timelineMode === "release"
                    ? "bg-surface-subtle text-accent"
                    : "text-content-secondary hover:text-content-primary",
                )}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Release Order</span>
              </button>
            </div>

            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ArrowDownUp className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => setTimelineAscending(!timelineAscending)}
            >
              {timelineMode === "chronology"
                ? timelineAscending
                  ? "Past → Future"
                  : "Future → Past"
                : timelineAscending
                  ? "Oldest → Newest"
                  : "Newest → Oldest"}
            </Button>
          </div>
        }
      />

      {/* Shared Unified Search & Filters Toolbar */}
      <CatalogToolbar
        mode="timeline"
        filteredEntries={filteredEntries}
        hasReleaseMetadata={hasReleaseMetadata}
        searchPlaceholder="Search timeline by title, era, universe, year..."
      />

      {/* Section Navigation Bar (Jump to Era / Year + Expand/Collapse) */}
      {sectionIds.length > 0 ? (
        <div className="flex items-center justify-between gap-2 flex-wrap rounded-lg border border-border-subtle bg-surface/70 px-3 py-2">
          <div className="w-56 max-w-full">
            <Select
              aria-label={
                timelineMode === "chronology"
                  ? "Jump to Era"
                  : "Jump to Release Year"
              }
              value="all"
              onValueChange={handleJumpToSection}
              options={jumpOptions}
            />
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setCollapsedSections(
                allCollapsed ? new Set() : new Set(sectionIds),
              )
            }
          >
            {allCollapsed ? "Expand All" : "Collapse All"}
          </Button>
        </div>
      ) : null}

      {/* Timeline Content */}
      {isLoading ? (
        <div className="space-y-2.5">
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-5 w-5" strokeWidth={1.75} />}
          title="No timeline entries match"
          description="Try clearing your search query or adjusting the active timeline filters."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Reset All Filters
            </Button>
          }
        />
      ) : timelineMode === "chronology" ? (
        <div className="space-y-6">
          {eraGroups.map((group) => {
            const isCollapsed = collapsedSections.has(group.era.id);
            return (
              <section
                key={group.era.id}
                id={`timeline-section-${group.era.id}`}
                className="scroll-mt-20 space-y-3"
              >
                <div className="w-full rounded-lg border border-border-subtle bg-surface px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-section-title text-content-primary">
                      <button
                        type="button"
                        onClick={() => toggleSectionCollapse(group.era.id)}
                        aria-expanded={!isCollapsed}
                        aria-controls={`timeline-panel-${group.era.id}`}
                        className="w-full min-h-[44px] sm:min-h-0 flex items-center gap-2.5 text-left rounded-sm transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4 text-content-muted shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-content-muted shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{group.era.label}</span>
                        <span className="tabular-nums text-xs font-normal text-content-muted shrink-0">
                          ({group.entries.length}
                          {group.entries.length !== group.totalInEra
                            ? ` of ${group.totalInEra}`
                            : ""}{" "}
                          {group.entries.length === 1 && group.totalInEra === 1
                            ? "entry"
                            : "entries"}
                          )
                        </span>
                      </button>
                    </h2>
                    <p className="text-xs text-content-muted tabular-nums pl-6">
                      In-Universe Span: {group.spanLabel}
                    </p>
                  </div>

                  <div className="w-full sm:w-44 shrink-0">
                    <ProgressBar
                      size="sm"
                      value={group.completedInEra}
                      max={group.totalInEra}
                      label={`${group.completedInEra}/${group.totalInEra} watched`}
                      showValue
                    />
                  </div>
                </div>

                {!isCollapsed ? (
                  <div id={`timeline-panel-${group.era.id}`}>
                    {renderTimelineEntries(group.entries, false)}
                  </div>
                ) : null}
              </section>
            );
          })}

          {unclassifiedEntries.length > 0 ? (
            <section
              id="timeline-section-unclassified"
              className="scroll-mt-20 space-y-3"
            >
              <div className="w-full rounded-lg border border-dashed border-border bg-surface px-4 py-3">
                <h2 className="text-section-title text-content-primary">
                  <button
                    type="button"
                    onClick={() => toggleSectionCollapse("unclassified")}
                    aria-expanded={!collapsedSections.has("unclassified")}
                    aria-controls="timeline-panel-unclassified"
                    className="w-full min-h-[44px] sm:min-h-0 flex items-center gap-2.5 text-left rounded-sm transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                  >
                    {collapsedSections.has("unclassified") ? (
                      <ChevronRight className="h-4 w-4 text-content-muted shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-content-muted shrink-0" aria-hidden="true" />
                    )}
                    <HelpCircle
                      className="h-4 w-4 text-status-announcedText shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Unclassified Chronological Placement ({unclassifiedEntries.length})
                    </span>
                  </button>
                </h2>
                <p className="text-xs text-content-muted pl-6">
                  Confirmed catalog entries without an assigned in-universe chronology position.
                </p>
              </div>

              {!collapsedSections.has("unclassified") ? (
                <div id="timeline-panel-unclassified">
                  {renderTimelineEntries(unclassifiedEntries, true)}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : (
        <div className="space-y-6">
          {releaseGroups.map((group) => {
            const sectionKey = `year-${group.key}`;
            const isCollapsed = collapsedSections.has(sectionKey);
            return (
              <section
                key={sectionKey}
                id={`timeline-section-${sectionKey}`}
                className="scroll-mt-20 space-y-3"
              >
                <div className="w-full rounded-lg border border-border-subtle bg-surface px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-section-title text-content-primary tabular-nums">
                      <button
                        type="button"
                        onClick={() => toggleSectionCollapse(sectionKey)}
                        aria-expanded={!isCollapsed}
                        aria-controls={`timeline-panel-${sectionKey}`}
                        className="w-full min-h-[44px] sm:min-h-0 flex items-center gap-2.5 text-left rounded-sm transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4 text-content-muted shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-content-muted shrink-0" aria-hidden="true" />
                        )}
                        <span>{group.label}</span>
                        <span className="tabular-nums text-xs font-normal text-content-muted">
                          ({group.entries.length}
                          {group.entries.length !== group.totalInYear
                            ? ` of ${group.totalInYear}`
                            : ""}{" "}
                          {group.entries.length === 1 && group.totalInYear === 1
                            ? "release"
                            : "releases"}
                          )
                        </span>
                      </button>
                    </h2>
                    <p className="text-xs text-content-muted pl-6">
                      Real-world US release sequence (chronology # shown per entry)
                    </p>
                  </div>

                  <div className="w-full sm:w-44 shrink-0">
                    <ProgressBar
                      size="sm"
                      value={group.completedInYear}
                      max={group.totalInYear}
                      label={`${group.completedInYear}/${group.totalInYear} watched`}
                      showValue
                    />
                  </div>
                </div>

                {!isCollapsed ? (
                  <div id={`timeline-panel-${sectionKey}`}>
                    {renderTimelineEntries(group.entries, true)}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
