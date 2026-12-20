import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCheck,
  ChevronDown,
  Filter,
  LayoutGrid,
  List,
  MoreHorizontal,
  RotateCcw,
  Rows3,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import { useCatalogData } from "@/app/CatalogDataProvider";
import { ALL_MEDIA_FORMATS } from "@/components/cards/formatMeta";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FilterChip,
  IconButton,
  SearchInput,
  Select,
  showActionToast,
} from "@/components/ui";
import { CANONICAL_ERAS } from "@/data/eras";
import { UNIVERSE_DEFINITIONS } from "@/data/universes";
import {
  RELEASE_YEAR_RANGE_PRESETS,
  countActiveFilters,
  getAvailableDecades,
  getAvailablePhases,
  getAvailableReleaseMedia,
  getAvailableReleaseYears,
  getAvailableSagas,
  isChronologicallyClassified,
  type ChronologyStatusFilter,
  type ReleaseStatusFilter,
  type SortOption,
  type StatusFilter,
} from "@/domain/selectors";
import { cn } from "@/lib/cn";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";
import type {
  CatalogEntry,
  EraId,
  ReleaseMediumType,
} from "@/types/catalog";
import type { ViewMode } from "@/types/progress";
import { ActiveFilterChips } from "./ActiveFilterChips";
import { FilterSheet } from "./FilterSheet";

export interface CatalogToolbarProps {
  mode?: "watchlist" | "timeline";
  filteredEntries: readonly CatalogEntry[];
  hasReleaseMetadata: boolean;
  searchPlaceholder?: string;
}

export function CatalogToolbar({
  mode = "watchlist",
  filteredEntries,
  hasReleaseMetadata,
  searchPlaceholder = "Search titles, years, universes, formats...",
}: CatalogToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const { catalog, totalCount, preferences, bulkUpdateStatus } = useCatalogData();
  const setFilterDrawerOpen = useUiStore((s) => s.setFilterDrawerOpen);

  const {
    search,
    status,
    eraId,
    universe,
    selectedTypes,
    decade,
    favoritesOnly,
    releaseStatus,
    releaseYearFilter = "all",
    releaseMedium = "all",
    chronologyStatus = "all",
    phase = "all",
    saga = "all",
    sortBy,
    viewMode,
    setSearch,
    setStatus,
    setEraId,
    setUniverse,
    toggleType,
    clearTypes,
    setDecade,
    setFavoritesOnly,
    setReleaseStatus,
    setReleaseYearFilter,
    setReleaseMedium,
    setChronologyStatus,
    setPhase,
    setSaga,
    setSortBy,
    setViewMode,
    resetFilters,
  } = useFilterStore();

  const [bulkAction, setBulkAction] = useState<"mark" | "reset" | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const decadeOptions = useMemo(() => getAvailableDecades(catalog), [catalog]);
  const releaseMediaOptions = useMemo(
    () => getAvailableReleaseMedia(catalog),
    [catalog],
  );
  const phaseOptions = useMemo(() => getAvailablePhases(catalog), [catalog]);
  const sagaOptions = useMemo(() => getAvailableSagas(catalog), [catalog]);
  const hasUnclassifiedChronology = useMemo(
    () => catalog.some((entry) => !isChronologicallyClassified(entry)),
    [catalog],
  );

  const releaseYearOptions = useMemo(() => {
    const years = getAvailableReleaseYears(catalog);
    const hasUnknown = catalog.some((e) => e.releaseYear === null);
    return [
      ...RELEASE_YEAR_RANGE_PRESETS,
      ...years.map((y) => ({ value: String(y), label: `Year: ${y}` })),
      ...(hasUnknown ? [{ value: "unknown", label: "Unknown Release Year" }] : []),
    ];
  }, [catalog]);

  const sortOptions: { value: SortOption; label: string }[] = useMemo(
    () => [
      {
        value: "chronology-asc",
        label: "Chronological Viewing Order (Past → Future)",
      },
      {
        value: "chronology-desc",
        label: "Chronological Viewing Order (Future → Past)",
      },
      {
        value: "release-asc",
        label: hasReleaseMetadata
          ? "Release Order (Oldest → Newest)"
          : "Release Order (Dates not recorded)",
      },
      {
        value: "release-desc",
        label: hasReleaseMetadata
          ? "Release Order (Newest → Oldest)"
          : "Release Order Desc (Dates not recorded)",
      },
      { value: "title-asc", label: "Title (A → Z)" },
      { value: "title-desc", label: "Title (Z → A)" },
      { value: "watched-recent", label: "Recently Watched" },
      { value: "unwatched-first", label: "Unwatched First" },
      { value: "watched-first", label: "Watched First" },
      { value: "status", label: "In Progress First" },
    ],
    [hasReleaseMetadata],
  );

  // `/` keyboard shortcut focuses catalog search when not typing in an input.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const activeCount = countActiveFilters({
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
  });

  const secondaryCount = useMemo(() => {
    let count = 0;
    if (mode === "timeline" && status !== "all") count++;
    if (decade !== "all") count++;
    if (releaseStatus !== "all") count++;
    if (releaseYearFilter !== "all") count++;
    if (releaseMedium !== "all") count++;
    if (chronologyStatus !== "all") count++;
    if (phase !== "all") count++;
    if (saga !== "all") count++;
    return count;
  }, [
    mode,
    status,
    decade,
    releaseStatus,
    releaseYearFilter,
    releaseMedium,
    chronologyStatus,
    phase,
    saga,
  ]);

  const handleBulkConfirm = async () => {
    const ids = filteredEntries.map((e) => e.id);
    if (ids.length === 0) return;

    if (bulkAction === "mark") {
      const updated = await bulkUpdateStatus(ids, "completed");
      if (updated >= 0) {
        showActionToast({
          message: `Marked ${updated} entries as watched`,
        });
      }
    } else if (bulkAction === "reset") {
      const updated = await bulkUpdateStatus(ids, "not_started");
      if (updated >= 0) {
        showActionToast({
          message: `Reset viewing status for ${updated} entries`,
        });
      }
    }
    setBulkAction(null);
  };

  const viewButtons: { mode: ViewMode; label: string; icon: typeof List }[] = [
    { mode: "list", label: "List view", icon: List },
    { mode: "compact", label: "Compact grid", icon: LayoutGrid },
    { mode: "detailed", label: "Detailed cards", icon: Rows3 },
  ];

  const activeSortLabel =
    mode === "watchlist"
      ? sortOptions.find((o) => o.value === sortBy)?.label
      : undefined;

  const releaseStatusOptions: { value: string; label: string }[] = [
    { value: "all", label: "All Availability" },
    { value: "released", label: "Released" },
    { value: "upcoming", label: "All Upcoming / Announced" },
    { value: "confirmed_upcoming", label: "Confirmed Upcoming" },
    { value: "announced_tbd", label: "Announced TBA" },
    ...(preferences.showSpeculativeEntries
      ? [{ value: "speculative", label: "Speculative / Rumored" }]
      : []),
  ];

  return (
    <div className="space-y-3">
      {/* Row 1: Search + Mobile Filters + Sort (Watchlist) + View Switcher + Bulk Menu */}
      <div className="flex flex-col lg:flex-row gap-2.5">
        <div className="flex-1 min-w-0">
          <SearchInput
            ref={searchRef}
            value={search}
            onValueChange={setSearch}
            placeholder={searchPlaceholder}
            shortcutHint="/"
            aria-label={
              mode === "timeline"
                ? "Search chronological timeline"
                : "Search Marvel catalog"
            }
          />
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
          <Button
            variant="secondary"
            size="md"
            className="lg:hidden shrink-0"
            onClick={() => setFilterDrawerOpen(true)}
            leftIcon={<Filter className="h-4 w-4" strokeWidth={1.75} />}
          >
            <span>Filters</span>
            {activeCount > 0 ? (
              <span className="ml-0.5 rounded-full bg-accent px-1.5 py-0.2 text-[11px] font-semibold text-accent-foreground tabular-nums">
                {activeCount}
              </span>
            ) : null}
          </Button>

          {mode === "watchlist" ? (
            <>
              <div className="flex-1 min-w-[140px] sm:flex-none sm:w-[220px] lg:w-[250px]">
                <Select
                  aria-label="Sort order"
                  value={sortBy}
                  onValueChange={(v) => setSortBy(v as SortOption)}
                  options={sortOptions}
                />
              </div>

              {/* View Switcher */}
              <div
                role="group"
                aria-label="View layout"
                className="inline-flex rounded-md border border-border bg-surface p-0.5 shrink-0"
              >
                {viewButtons.map((btn) => {
                  const Icon = btn.icon;
                  const active = viewMode === btn.mode;
                  return (
                    <button
                      key={btn.mode}
                      type="button"
                      aria-label={btn.label}
                      aria-pressed={active}
                      onClick={() => setViewMode(btn.mode)}
                      className={cn(
                        "inline-flex h-10 w-10 md:h-8 md:w-8 items-center justify-center rounded-sm transition-colors",
                        active
                          ? "bg-surface-subtle text-accent"
                          : "text-content-muted hover:text-content-primary",
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>

              {/* Bulk Actions Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    variant="secondary"
                    size="md"
                    aria-label="Bulk catalog actions"
                    icon={<MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />}
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    Filtered Entries ({filteredEntries.length})
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    disabled={filteredEntries.length === 0}
                    icon={<CheckCheck className="h-4 w-4" strokeWidth={1.75} />}
                    onSelect={() => setBulkAction("mark")}
                  >
                    Mark visible as watched
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    destructive
                    disabled={filteredEntries.length === 0}
                    icon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
                    onSelect={() => setBulkAction("reset")}
                  >
                    Reset visible status
                  </DropdownMenuItem>
                  {activeCount > 0 ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        icon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
                        onSelect={resetFilters}
                      >
                        Clear all filters
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null}
        </div>
      </div>

      {/* Row 2 (Desktop >= 1024px): Primary Inline Filters + More Filters Trigger */}
      <div className="hidden lg:flex lg:items-center lg:gap-2.5 lg:flex-wrap">
        {mode === "timeline" ? (
          <div className="w-36">
            <Select
              aria-label="Filter by Watch Status"
              value={status}
              onValueChange={(v) => setStatus(v as StatusFilter)}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "not_started", label: "Unwatched" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Watched" },
              ]}
            />
          </div>
        ) : null}

        <div className="w-44">
          <Select
            aria-label="Filter by Era"
            value={eraId}
            onValueChange={(v) => setEraId(v as EraId | "all")}
            options={[
              { value: "all", label: "All Eras" },
              ...CANONICAL_ERAS.map((e) => ({ value: e.id, label: e.label })),
            ]}
          />
        </div>

        <div className="w-48">
          <Select
            aria-label="Filter by Universe"
            value={universe}
            onValueChange={setUniverse}
            options={[
              { value: "all", label: "All Universes" },
              ...UNIVERSE_DEFINITIONS.map((u) => ({
                value: u.id,
                label: u.label,
              })),
            ]}
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="secondary"
              size="md"
              rightIcon={<ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              <span>
                {selectedTypes.length > 0
                  ? `Formats (${selectedTypes.length})`
                  : "All Formats"}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Media Formats</span>
              {selectedTypes.length > 0 ? (
                <button
                  type="button"
                  onClick={clearTypes}
                  className="text-[11px] font-medium text-accent hover:underline"
                >
                  Clear
                </button>
              ) : null}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {ALL_MEDIA_FORMATS.map((format) => (
              <DropdownMenuCheckboxItem
                key={format}
                checked={selectedTypes.includes(format)}
                onCheckedChange={() => toggleType(format)}
                onSelect={(e) => e.preventDefault()}
              >
                {format}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant={advancedOpen || secondaryCount > 0 ? "primary" : "secondary"}
          size="md"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((v) => !v)}
          leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />}
        >
          <span>Release &amp; Canon Filters</span>
          {secondaryCount > 0 ? (
            <span className="ml-0.5 rounded-full bg-surface/20 px-1.5 text-[11px] font-semibold tabular-nums">
              {secondaryCount}
            </span>
          ) : null}
        </Button>

        <FilterChip
          label="Favorites"
          icon={<Star className="h-3.5 w-3.5" strokeWidth={1.75} />}
          selected={favoritesOnly}
          onToggle={() => setFavoritesOnly(!favoritesOnly)}
        />

        {activeCount > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />}
          >
            Reset
          </Button>
        ) : null}
      </div>

      {/* Expandable Desktop Secondary Filters Panel */}
      {advancedOpen ? (
        <div className="hidden lg:grid lg:grid-cols-4 gap-3 rounded-lg border border-border-subtle bg-surface p-3">
          <Select
            label="Release Availability"
            aria-label="Filter by Release Availability"
            value={releaseStatus}
            onValueChange={(v) => setReleaseStatus(v as ReleaseStatusFilter)}
            options={releaseStatusOptions}
          />

          <Select
            label="Release Year / Span"
            aria-label="Filter by Release Year"
            value={releaseYearFilter}
            onValueChange={setReleaseYearFilter}
            options={[
              { value: "all", label: "All Release Years" },
              ...releaseYearOptions,
            ]}
          />

          <Select
            label="Release Medium"
            aria-label="Filter by Release Medium"
            value={releaseMedium}
            onValueChange={(v) => setReleaseMedium(v as ReleaseMediumType | "all")}
            options={[
              { value: "all", label: "All Release Media" },
              ...releaseMediaOptions,
            ]}
          />

          <Select
            label="In-Universe Decade"
            aria-label="Filter by In-Universe Decade"
            value={decade}
            onValueChange={setDecade}
            options={[
              { value: "all", label: "All Decades" },
              ...decadeOptions,
            ]}
          />

          {phaseOptions.length > 0 ? (
            <Select
              label="MCU Phase"
              aria-label="Filter by MCU Phase"
              value={phase}
              onValueChange={setPhase}
              options={[
                { value: "all", label: "All Phases" },
                ...phaseOptions.map((p) => ({ value: p, label: p })),
              ]}
            />
          ) : null}

          {sagaOptions.length > 0 ? (
            <Select
              label="Saga"
              aria-label="Filter by Saga"
              value={saga}
              onValueChange={setSaga}
              options={[
                { value: "all", label: "All Sagas" },
                ...sagaOptions.map((s) => ({ value: s, label: s })),
              ]}
            />
          ) : null}

          {hasUnclassifiedChronology ? (
            <Select
              label="Chronology Placement"
              aria-label="Filter by Chronological Classification"
              value={chronologyStatus}
              onValueChange={(v) =>
                setChronologyStatus(v as ChronologyStatusFilter)
              }
              options={[
                { value: "all", label: "All Entries" },
                { value: "classified", label: "Classified Chronology Only" },
                { value: "unclassified", label: "Unclassified Placement Only" },
              ]}
            />
          ) : null}
        </div>
      ) : null}

      {/* Row 3: Active Filter Chips & Live Count */}
      <ActiveFilterChips
        visibleCount={filteredEntries.length}
        totalCount={totalCount}
        activeSortLabel={activeSortLabel}
      />

      {/* Responsive Tablet/Mobile Filter Drawer */}
      <FilterSheet
        decadeOptions={decadeOptions}
        releaseYearOptions={releaseYearOptions}
        releaseMediumOptions={releaseMediaOptions}
        phaseOptions={phaseOptions}
        sagaOptions={sagaOptions}
        hasUnclassifiedChronology={hasUnclassifiedChronology}
        sortOptions={sortOptions}
        showSortSelector={mode === "watchlist"}
      />

      {/* Confirmation Dialog for Bulk Actions */}
      {mode === "watchlist" ? (
        <ConfirmDialog
          open={bulkAction !== null}
          onOpenChange={(open) => {
            if (!open) setBulkAction(null);
          }}
          title={
            bulkAction === "mark"
              ? `Mark ${filteredEntries.length} entries as watched?`
              : `Reset status for ${filteredEntries.length} entries?`
          }
          description={
            bulkAction === "mark"
              ? "This will update the viewing status to Completed for every currently visible entry."
              : "This will reset viewing status to Not Started for every currently visible entry."
          }
          confirmLabel={
            bulkAction === "mark" ? "Mark Watched" : "Reset Status"
          }
          destructive={bulkAction === "reset"}
          onConfirm={() => void handleBulkConfirm()}
        />
      ) : null}
    </div>
  );
}
