import { useCatalogData } from "@/app/CatalogDataProvider";
import { ALL_MEDIA_FORMATS, FORMAT_VISUAL_META } from "@/components/cards/formatMeta";
import {
  Button,
  Checkbox,
  Drawer,
  FilterChip,
  Select,
} from "@/components/ui";
import { CANONICAL_ERAS } from "@/data/eras";
import { UNIVERSE_DEFINITIONS } from "@/data/universes";
import type {
  ChronologyStatusFilter,
  ReleaseStatusFilter,
  SortOption,
  StatusFilter,
} from "@/domain/selectors";
import { useFilterStore } from "@/store/useFilterStore";
import { useUiStore } from "@/store/useUiStore";
import type { EraId, ReleaseMediumType } from "@/types/catalog";

export interface FilterSheetProps {
  decadeOptions: { value: string; label: string }[];
  releaseYearOptions: { value: string; label: string }[];
  releaseMediumOptions: { value: ReleaseMediumType; label: string }[];
  phaseOptions: string[];
  sagaOptions: string[];
  hasUnclassifiedChronology: boolean;
  sortOptions?: { value: SortOption; label: string }[];
  showSortSelector?: boolean;
}

export function FilterSheet({
  decadeOptions,
  releaseYearOptions,
  releaseMediumOptions,
  phaseOptions,
  sagaOptions,
  hasUnclassifiedChronology,
  sortOptions = [],
  showSortSelector = true,
}: FilterSheetProps) {
  const open = useUiStore((s) => s.filterDrawerOpen);
  const setOpen = useUiStore((s) => s.setFilterDrawerOpen);
  const { preferences } = useCatalogData();

  const {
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
    resetFilters,
  } = useFilterStore();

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
    <Drawer
      open={open}
      onOpenChange={setOpen}
      placement="responsive"
      title="Filter & Sort Catalog"
      description="Combine viewing status, eras, universes, release metadata, and formats."
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button variant="secondary" size="sm" onClick={resetFilters}>
            Reset All
          </Button>
          <Button variant="primary" size="sm" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {showSortSelector && sortOptions.length > 0 ? (
          <Select
            label="Viewing Order / Sort"
            value={sortBy}
            onValueChange={(v) => setSortBy(v as SortOption)}
            options={sortOptions}
          />
        ) : null}

        <Select
          label="Watch Status"
          value={status}
          onValueChange={(v) => setStatus(v as StatusFilter)}
          options={[
            { value: "all", label: "All Statuses" },
            { value: "not_started", label: "Unwatched" },
            { value: "in_progress", label: "In Progress" },
            { value: "completed", label: "Watched" },
          ]}
        />

        <Select
          label="Era / Canon Period"
          value={eraId}
          onValueChange={(v) => setEraId(v as EraId | "all")}
          options={[
            { value: "all", label: "All Eras" },
            ...CANONICAL_ERAS.map((e) => ({ value: e.id, label: e.label })),
          ]}
        />

        <Select
          label="Universe"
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

        <Select
          label="In-Universe Decade"
          value={decade}
          onValueChange={setDecade}
          options={[
            { value: "all", label: "All In-Universe Decades" },
            ...decadeOptions,
          ]}
        />

        <Select
          label="Release Availability"
          value={releaseStatus}
          onValueChange={(v) => setReleaseStatus(v as ReleaseStatusFilter)}
          options={releaseStatusOptions}
        />

        {releaseYearOptions.length > 0 ? (
          <Select
            label="Release Year / Span"
            value={releaseYearFilter}
            onValueChange={setReleaseYearFilter}
            options={[
              { value: "all", label: "All Release Years" },
              ...releaseYearOptions,
            ]}
          />
        ) : null}

        {releaseMediumOptions.length > 0 ? (
          <Select
            label="Release Medium"
            value={releaseMedium}
            onValueChange={(v) => setReleaseMedium(v as ReleaseMediumType | "all")}
            options={[
              { value: "all", label: "All Release Media" },
              ...releaseMediumOptions,
            ]}
          />
        ) : null}

        {phaseOptions.length > 0 ? (
          <Select
            label="MCU Phase"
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
            label="Chronological Classification"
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

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-content-secondary">
              Media Formats
            </span>
            {selectedTypes.length > 0 ? (
              <button
                type="button"
                onClick={clearTypes}
                className="text-xs text-accent hover:underline"
              >
                All formats
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_MEDIA_FORMATS.map((format) => {
              const meta = FORMAT_VISUAL_META[format];
              return (
                <FilterChip
                  key={format}
                  label={format}
                  icon={meta.renderIcon()}
                  selected={selectedTypes.includes(format)}
                  onToggle={() => toggleType(format)}
                />
              );
            })}
          </div>
        </div>

        <div className="border-t border-border-subtle pt-4 pb-2">
          <Checkbox
            checked={favoritesOnly}
            onCheckedChange={setFavoritesOnly}
            label="Show Favorites Only"
          />
        </div>
      </div>
    </Drawer>
  );
}
