import { create } from "zustand";
import {
  DEFAULT_CATALOG_FILTERS,
  type CatalogFilters,
  type ChronologyStatusFilter,
  type ReleaseStatusFilter,
  type SortOption,
  type StatusFilter,
  type TimelineMode,
} from "@/domain/selectors";
import type {
  EraId,
  MediaFormat,
  ReleaseMediumType,
} from "@/types/catalog";
import type { ViewMode } from "@/types/progress";

interface FilterState extends CatalogFilters {
  sortBy: SortOption;
  viewMode: ViewMode;
  timelineMode: TimelineMode;
  timelineAscending: boolean;
  setSearch: (search: string) => void;
  setStatus: (status: StatusFilter) => void;
  setEraId: (eraId: EraId | "all") => void;
  setUniverse: (universe: string | "all") => void;
  toggleType: (type: MediaFormat) => void;
  setSelectedTypes: (types: MediaFormat[]) => void;
  clearTypes: () => void;
  setDecade: (decade: string | "all") => void;
  setFavoritesOnly: (favoritesOnly: boolean) => void;
  setReleaseStatus: (releaseStatus: ReleaseStatusFilter) => void;
  setReleaseYearFilter: (releaseYearFilter: string | "all") => void;
  setReleaseMedium: (releaseMedium: ReleaseMediumType | "all") => void;
  setChronologyStatus: (chronologyStatus: ChronologyStatusFilter) => void;
  setPhase: (phase: string | "all") => void;
  setSaga: (saga: string | "all") => void;
  setSortBy: (sortBy: SortOption) => void;
  setViewMode: (viewMode: ViewMode) => void;
  setTimelineMode: (timelineMode: TimelineMode) => void;
  setTimelineAscending: (timelineAscending: boolean) => void;
  applyPreset: (
    patch: Partial<CatalogFilters> & {
      sortBy?: SortOption;
      timelineMode?: TimelineMode;
      timelineAscending?: boolean;
    },
  ) => void;
  resetFilters: () => void;
}

export const useFilterStore = create<FilterState>((set) => ({
  ...DEFAULT_CATALOG_FILTERS,
  sortBy: "chronology-asc",
  viewMode: "list",
  timelineMode: "chronology",
  timelineAscending: true,

  setSearch: (search) => set({ search }),
  setStatus: (status) => set({ status }),
  setEraId: (eraId) => set({ eraId }),
  setUniverse: (universe) => set({ universe }),
  toggleType: (type) =>
    set((state) => {
      const exists = state.selectedTypes.includes(type);
      return {
        selectedTypes: exists
          ? state.selectedTypes.filter((t) => t !== type)
          : [...state.selectedTypes, type],
      };
    }),
  setSelectedTypes: (selectedTypes) => set({ selectedTypes }),
  clearTypes: () => set({ selectedTypes: [] }),
  setDecade: (decade) => set({ decade }),
  setFavoritesOnly: (favoritesOnly) => set({ favoritesOnly }),
  setReleaseStatus: (releaseStatus) => set({ releaseStatus }),
  setReleaseYearFilter: (releaseYearFilter) => set({ releaseYearFilter }),
  setReleaseMedium: (releaseMedium) => set({ releaseMedium }),
  setChronologyStatus: (chronologyStatus) => set({ chronologyStatus }),
  setPhase: (phase) => set({ phase }),
  setSaga: (saga) => set({ saga }),
  setSortBy: (sortBy) => set({ sortBy }),
  setViewMode: (viewMode) => set({ viewMode }),
  setTimelineMode: (timelineMode) => set({ timelineMode }),
  setTimelineAscending: (timelineAscending) => set({ timelineAscending }),
  applyPreset: (patch) =>
    set(() => ({
      ...DEFAULT_CATALOG_FILTERS,
      ...patch,
    })),
  resetFilters: () => set({ ...DEFAULT_CATALOG_FILTERS }),
}));
