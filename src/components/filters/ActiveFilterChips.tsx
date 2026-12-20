import { ERA_BY_ID } from "@/data/eras";
import { FilterChip } from "@/components/ui";
import {
  RELEASE_MEDIUM_LABELS,
  countActiveFilters,
  getEntryDecadeLabel,
  getReleaseYearFilterLabel,
} from "@/domain/selectors";
import { useFilterStore } from "@/store/useFilterStore";

export interface ActiveFilterChipsProps {
  visibleCount: number;
  totalCount: number;
  activeSortLabel?: string;
}

const STATUS_LABELS: Record<string, string> = {
  not_started: "Unwatched",
  in_progress: "In Progress",
  completed: "Watched",
};

const RELEASE_STATUS_LABELS: Record<string, string> = {
  released: "Released",
  upcoming: "All Upcoming / Announced",
  confirmed_upcoming: "Confirmed Upcoming",
  announced_tbd: "Announced TBA",
  speculative: "Speculative",
};

export function ActiveFilterChips({
  visibleCount,
  totalCount,
  activeSortLabel,
}: ActiveFilterChipsProps) {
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
    setSearch,
    setStatus,
    setEraId,
    setUniverse,
    toggleType,
    setDecade,
    setFavoritesOnly,
    setReleaseStatus,
    setReleaseYearFilter,
    setReleaseMedium,
    setChronologyStatus,
    setPhase,
    setSaga,
    resetFilters,
  } = useFilterStore();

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

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {search.trim() ? (
          <FilterChip
            label={`Search: "${search.trim()}"`}
            onRemove={() => setSearch("")}
          />
        ) : null}

        {status !== "all" ? (
          <FilterChip
            label={`Status: ${STATUS_LABELS[status] ?? status}`}
            onRemove={() => setStatus("all")}
          />
        ) : null}

        {eraId !== "all" ? (
          <FilterChip
            label={`Era: ${ERA_BY_ID.get(eraId)?.label ?? eraId}`}
            onRemove={() => setEraId("all")}
          />
        ) : null}

        {universe !== "all" ? (
          <FilterChip
            label={`Universe: ${universe}`}
            onRemove={() => setUniverse("all")}
          />
        ) : null}

        {selectedTypes.map((type) => (
          <FilterChip
            key={type}
            label={`Format: ${type}`}
            onRemove={() => toggleType(type)}
          />
        ))}

        {decade !== "all" ? (
          <FilterChip
            label={`Era Decade: ${getEntryDecadeLabel(decade)}`}
            onRemove={() => setDecade("all")}
          />
        ) : null}

        {releaseYearFilter !== "all" ? (
          <FilterChip
            label={`Release Year: ${getReleaseYearFilterLabel(releaseYearFilter)}`}
            onRemove={() => setReleaseYearFilter("all")}
          />
        ) : null}

        {releaseMedium !== "all" ? (
          <FilterChip
            label={`Medium: ${RELEASE_MEDIUM_LABELS[releaseMedium] ?? releaseMedium}`}
            onRemove={() => setReleaseMedium("all")}
          />
        ) : null}

        {releaseStatus !== "all" ? (
          <FilterChip
            label={`Availability: ${RELEASE_STATUS_LABELS[releaseStatus] ?? releaseStatus}`}
            onRemove={() => setReleaseStatus("all")}
          />
        ) : null}

        {chronologyStatus !== "all" ? (
          <FilterChip
            label={`Chronology: ${chronologyStatus === "classified" ? "Classified" : "Unclassified"}`}
            onRemove={() => setChronologyStatus("all")}
          />
        ) : null}

        {phase !== "all" ? (
          <FilterChip
            label={`Phase: ${phase}`}
            onRemove={() => setPhase("all")}
          />
        ) : null}

        {saga !== "all" ? (
          <FilterChip
            label={`Saga: ${saga}`}
            onRemove={() => setSaga("all")}
          />
        ) : null}

        {favoritesOnly ? (
          <FilterChip
            label="Favorites Only"
            onRemove={() => setFavoritesOnly(false)}
          />
        ) : null}

        {activeCount > 1 ? (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-content-muted hover:text-accent px-1.5 py-1 transition-colors"
          >
            Clear all
          </button>
        ) : null}
      </div>

      <div className="flex items-center gap-3 ml-auto">
        {activeSortLabel ? (
          <span className="text-[11px] text-content-muted sm:hidden truncate max-w-[160px]">
            {activeSortLabel}
          </span>
        ) : null}
        <p
          aria-live="polite"
          className="tabular-nums text-xs font-medium text-content-secondary shrink-0"
        >
          Showing <span className="text-content-primary">{visibleCount}</span> of{" "}
          {totalCount} entries
        </p>
      </div>
    </div>
  );
}
