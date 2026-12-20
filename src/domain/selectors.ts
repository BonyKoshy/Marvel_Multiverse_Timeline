import { CANONICAL_ERAS } from "@/data/eras";
import { normalizeLookupText, normalizeSearchText } from "@/domain/normalize";
import type {
  CatalogEntry,
  EraDefinition,
  EraId,
  MediaFormat,
  ReleaseMediumType,
  ReleaseStatus,
} from "@/types/catalog";
import type { QueueItem, UserProgress, WatchStatus } from "@/types/progress";

export type ReleaseStatusFilter = ReleaseStatus | "upcoming" | "all";

export type TimelineMode = "chronology" | "release";

export type ChronologyStatusFilter = "all" | "classified" | "unclassified";

export type StatusFilter = "all" | "not_started" | "in_progress" | "completed";

export type SortOption =
  | "chronology-asc"
  | "chronology-desc"
  | "release-asc"
  | "release-desc"
  | "title-asc"
  | "title-desc"
  | "watched-recent"
  | "status"
  | "unwatched-first"
  | "watched-first";

export interface CatalogFilters {
  search: string;
  status: StatusFilter;
  eraId: EraId | "all";
  universe: string | "all";
  selectedTypes: readonly MediaFormat[];
  decade: string | "all";
  favoritesOnly: boolean;
  releaseStatus: ReleaseStatusFilter;
  releaseYearFilter?: string | "all";
  releaseMedium?: ReleaseMediumType | "all";
  chronologyStatus?: ChronologyStatusFilter;
  phase?: string | "all";
  saga?: string | "all";
}

export const DEFAULT_CATALOG_FILTERS: CatalogFilters = {
  search: "",
  status: "all",
  eraId: "all",
  universe: "all",
  selectedTypes: [],
  decade: "all",
  favoritesOnly: false,
  releaseStatus: "all",
  releaseYearFilter: "all",
  releaseMedium: "all",
  chronologyStatus: "all",
  phase: "all",
  saga: "all",
};

export const RELEASE_MEDIUM_LABELS: Record<ReleaseMediumType, string> = {
  theatrical: "Theatrical",
  streaming: "Streaming",
  television: "Television",
  digital: "Digital",
  print_comic: "Print Comic",
  digital_comic: "Digital Comic",
  home_media: "Home Media",
  special: "Special",
  other: "Other",
};

export const RELEASE_YEAR_RANGE_PRESETS: readonly { value: string; label: string }[] = [
  { value: "2026-2027", label: "2026 – 2027 (Current / Upcoming)" },
  { value: "2020-2025", label: "2020 – 2025 (Multiverse Era Releases)" },
  { value: "2016-2019", label: "2016 – 2019 (Phase 3 Releases)" },
  { value: "2008-2015", label: "2008 – 2015 (Early MCU Releases)" },
  { value: "1992-2007", label: "1992 – 2007 (Pre-MCU Releases)" },
];

export function isChronologicallyClassified(entry: CatalogEntry): boolean {
  return entry.chronologyOrder !== null && Number.isFinite(entry.chronologyOrder);
}

export function getEntryDecadeKey(startYear: number): string {
  if (startYear <= 0) return "ancient-bc";
  return String(Math.floor(startYear / 10) * 10);
}

export function getEntryDecadeLabel(decadeKey: string): string {
  if (decadeKey === "ancient-bc") return "Ancient (BC)";
  return `${decadeKey}s`;
}

export function getAvailableDecades(
  catalog: readonly CatalogEntry[],
): { value: string; label: string }[] {
  const keys = new Set<string>();
  for (const entry of catalog) {
    keys.add(getEntryDecadeKey(entry.startYear));
  }
  return [...keys]
    .sort((a, b) => {
      if (a === "ancient-bc") return -1;
      if (b === "ancient-bc") return 1;
      return Number(a) - Number(b);
    })
    .map((key) => ({ value: key, label: getEntryDecadeLabel(key) }));
}

export function getAvailableReleaseYears(
  catalog: readonly CatalogEntry[],
): number[] {
  const years = new Set<number>();
  for (const entry of catalog) {
    if (typeof entry.releaseYear === "number" && Number.isFinite(entry.releaseYear)) {
      years.add(entry.releaseYear);
    }
  }
  return [...years].sort((a, b) => b - a);
}

export function getAvailableReleaseMedia(
  catalog: readonly CatalogEntry[],
): { value: ReleaseMediumType; label: string }[] {
  const present = new Set<ReleaseMediumType>();
  for (const entry of catalog) {
    if (entry.releaseType) {
      present.add(entry.releaseType);
    }
  }
  return (Object.keys(RELEASE_MEDIUM_LABELS) as ReleaseMediumType[])
    .filter((key) => present.has(key))
    .map((key) => ({ value: key, label: RELEASE_MEDIUM_LABELS[key] }));
}

export function getAvailablePhases(catalog: readonly CatalogEntry[]): string[] {
  const phases = new Set<string>();
  for (const entry of catalog) {
    if (entry.phase) phases.add(entry.phase);
  }
  return [...phases];
}

export function getAvailableSagas(catalog: readonly CatalogEntry[]): string[] {
  const sagas = new Set<string>();
  for (const entry of catalog) {
    if (entry.saga) sagas.add(entry.saga);
  }
  return [...sagas];
}

export function getReleaseYearFilterLabel(value: string): string {
  const preset = RELEASE_YEAR_RANGE_PRESETS.find((p) => p.value === value);
  if (preset) return preset.label;
  if (value === "unknown") return "Unknown Release Year";
  return value;
}

export function getChronologicalPositionMap(
  catalog: readonly CatalogEntry[],
): ReadonlyMap<string, number> {
  const classified = catalog
    .filter(isChronologicallyClassified)
    .sort((a, b) => compareChronology(a, b, true));
  const map = new Map<string, number>();
  classified.forEach((entry, index) => {
    map.set(entry.id, index + 1);
  });
  return map;
}

export function getEffectiveReleaseStatus(
  entry: CatalogEntry,
): ReleaseStatus | undefined {
  if (entry.releaseStatus === "speculative") {
    return "speculative";
  }
  if (entry.verificationStatus === "announced") {
    return entry.releaseDateType === "exact" || entry.releaseDateType === "month"
      ? "confirmed_upcoming"
      : "announced_tbd";
  }
  if (
    entry.verificationStatus === "verified" ||
    entry.verificationStatus === "cross_verified" ||
    entry.verificationStatus === "estimated"
  ) {
    return "released";
  }
  return entry.releaseStatus;
}

export function getEntryWatchStatus(
  entryId: string,
  progressMap: ReadonlyMap<string, UserProgress>,
): WatchStatus {
  return progressMap.get(entryId)?.status ?? "not_started";
}

export function isEpisodicFormat(type: MediaFormat): boolean {
  return (
    type === "TV Series" || type === "Animated Series" || type === "Digital"
  );
}

export function matchesSearchQuery(
  entry: CatalogEntry,
  query: string,
): boolean {
  const rawQuery = normalizeLookupText(query);
  if (!rawQuery) return true;
  const foldedQuery = normalizeSearchText(query);

  const haystackParts: string[] = [
    entry.title,
    entry.yearLabel,
    entry.universe,
    entry.eraLabel,
    entry.type,
    ...(entry.legacyTitles ?? []),
    ...(entry.tags ?? []),
  ];
  if (entry.description) haystackParts.push(entry.description);
  if (entry.phase) haystackParts.push(entry.phase);
  if (entry.saga) haystackParts.push(entry.saga);
  if (entry.timelineNote) haystackParts.push(entry.timelineNote);
  if (entry.releaseYear !== null) haystackParts.push(String(entry.releaseYear));
  if (entry.releaseDate) haystackParts.push(entry.releaseDate);
  if (entry.releaseType) {
    haystackParts.push(RELEASE_MEDIUM_LABELS[entry.releaseType]);
  }

  return haystackParts.some((part) => {
    if (normalizeLookupText(part).includes(rawQuery)) return true;
    return foldedQuery.length > 0 && normalizeSearchText(part).includes(foldedQuery);
  });
}

function matchesReleaseYearFilter(
  entry: CatalogEntry,
  filterValue: string | "all" | undefined,
): boolean {
  if (!filterValue || filterValue === "all") return true;
  if (filterValue === "unknown") return entry.releaseYear === null;
  if (entry.releaseYear === null) return false;

  const rangeMatch = /^(\d{4})-(\d{4})$/.exec(filterValue);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    return entry.releaseYear >= start && entry.releaseYear <= end;
  }

  if (/^\d{4}$/.test(filterValue)) {
    return entry.releaseYear === Number(filterValue);
  }

  return true;
}

export function filterCatalogEntries(
  catalog: readonly CatalogEntry[],
  progressMap: ReadonlyMap<string, UserProgress>,
  filters: CatalogFilters,
  options: { showSpeculativeEntries?: boolean } = {},
): CatalogEntry[] {
  const typeSet = new Set(filters.selectedTypes);
  const showSpeculative = options.showSpeculativeEntries ?? false;
  const releaseYearFilter = filters.releaseYearFilter ?? "all";
  const releaseMedium = filters.releaseMedium ?? "all";
  const chronologyStatus = filters.chronologyStatus ?? "all";
  const phaseFilter = filters.phase ?? "all";
  const sagaFilter = filters.saga ?? "all";

  return catalog.filter((entry) => {
    const effectiveRelease = getEffectiveReleaseStatus(entry);
    if (!showSpeculative && effectiveRelease === "speculative") {
      return false;
    }

    if (filters.releaseStatus === "upcoming") {
      if (
        effectiveRelease !== "confirmed_upcoming" &&
        effectiveRelease !== "announced_tbd"
      ) {
        return false;
      }
    } else if (
      filters.releaseStatus !== "all" &&
      effectiveRelease !== filters.releaseStatus
    ) {
      return false;
    }

    if (!matchesReleaseYearFilter(entry, releaseYearFilter)) {
      return false;
    }

    if (releaseMedium !== "all" && entry.releaseType !== releaseMedium) {
      return false;
    }

    if (chronologyStatus === "classified" && !isChronologicallyClassified(entry)) {
      return false;
    }
    if (chronologyStatus === "unclassified" && isChronologicallyClassified(entry)) {
      return false;
    }

    if (phaseFilter !== "all" && entry.phase !== phaseFilter) {
      return false;
    }

    if (sagaFilter !== "all" && entry.saga !== sagaFilter) {
      return false;
    }

    const progress = progressMap.get(entry.id);
    const status: WatchStatus = progress?.status ?? "not_started";

    if (filters.status !== "all" && status !== filters.status) {
      return false;
    }

    if (filters.favoritesOnly && !progress?.isFavorite) {
      return false;
    }

    if (filters.eraId !== "all" && entry.eraId !== filters.eraId) {
      return false;
    }

    if (filters.universe !== "all" && entry.universe !== filters.universe) {
      return false;
    }

    if (typeSet.size > 0 && !typeSet.has(entry.type)) {
      return false;
    }

    if (
      filters.decade !== "all" &&
      getEntryDecadeKey(entry.startYear) !== filters.decade
    ) {
      return false;
    }

    if (!matchesSearchQuery(entry, filters.search)) {
      return false;
    }

    return true;
  });
}

function getReleaseSortKey(entry: CatalogEntry): string | null {
  if (entry.releaseDate) {
    return entry.releaseDate.padEnd(10, "-99").slice(0, 10);
  }
  if (typeof entry.releaseYear === "number") {
    return `${String(entry.releaseYear).padStart(4, "0")}-99-99`;
  }
  return null;
}

export function compareChronology(
  a: CatalogEntry,
  b: CatalogEntry,
  ascending: boolean = true,
): number {
  const ca = a.chronologyOrder;
  const cb = b.chronologyOrder;
  if (ca === null && cb === null) {
    return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
  }
  if (ca === null) return 1;
  if (cb === null) return -1;

  const diff = ascending ? ca - cb : cb - ca;
  if (diff !== 0) return diff;
  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

const STATUS_SORT_RANK: Record<WatchStatus, number> = {
  in_progress: 0,
  not_started: 1,
  completed: 2,
};

const UNWATCHED_FIRST_RANK: Record<WatchStatus, number> = {
  not_started: 0,
  in_progress: 1,
  completed: 2,
};

const WATCHED_FIRST_RANK: Record<WatchStatus, number> = {
  completed: 0,
  in_progress: 1,
  not_started: 2,
};

export function sortCatalogEntries(
  entries: readonly CatalogEntry[],
  progressMap: ReadonlyMap<string, UserProgress>,
  sortBy: SortOption,
): CatalogEntry[] {
  const copy = [...entries];

  copy.sort((a, b) => {
    switch (sortBy) {
      case "chronology-asc":
        return compareChronology(a, b, true);

      case "chronology-desc":
        return compareChronology(a, b, false);

      case "title-asc":
        return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);

      case "title-desc":
        return b.title.localeCompare(a.title) || b.id.localeCompare(a.id);

      case "release-asc":
      case "release-desc": {
        const ka = getReleaseSortKey(a);
        const kb = getReleaseSortKey(b);
        if (ka === null && kb === null) {
          return compareChronology(a, b, true);
        }
        if (ka === null) return 1;
        if (kb === null) return -1;
        const cmp = ka.localeCompare(kb);
        if (cmp !== 0) {
          return sortBy === "release-asc" ? cmp : -cmp;
        }
        return compareChronology(a, b, true);
      }

      case "watched-recent": {
        const pa = progressMap.get(a.id);
        const pb = progressMap.get(b.id);
        const ta = pa?.completedAt ? Date.parse(pa.completedAt) : null;
        const tb = pb?.completedAt ? Date.parse(pb.completedAt) : null;
        if (ta !== null && tb !== null && ta !== tb) {
          return tb - ta;
        }
        if (ta !== null && tb === null) return -1;
        if (ta === null && tb !== null) return 1;

        const ca = pa?.status === "completed" ? 0 : 1;
        const cb = pb?.status === "completed" ? 0 : 1;
        if (ca !== cb) return ca - cb;
        return compareChronology(a, b, true);
      }

      case "status": {
        const sa = STATUS_SORT_RANK[getEntryWatchStatus(a.id, progressMap)];
        const sb = STATUS_SORT_RANK[getEntryWatchStatus(b.id, progressMap)];
        if (sa !== sb) return sa - sb;
        return compareChronology(a, b, true);
      }

      case "unwatched-first": {
        const sa = UNWATCHED_FIRST_RANK[getEntryWatchStatus(a.id, progressMap)];
        const sb = UNWATCHED_FIRST_RANK[getEntryWatchStatus(b.id, progressMap)];
        if (sa !== sb) return sa - sb;
        return compareChronology(a, b, true);
      }

      case "watched-first": {
        const sa = WATCHED_FIRST_RANK[getEntryWatchStatus(a.id, progressMap)];
        const sb = WATCHED_FIRST_RANK[getEntryWatchStatus(b.id, progressMap)];
        if (sa !== sb) return sa - sb;
        return compareChronology(a, b, true);
      }
    }
  });

  return copy;
}

export interface EraGroup {
  era: EraDefinition;
  entries: CatalogEntry[];
  totalInEra: number;
  completedInEra: number;
  inProgressInEra: number;
  spanLabel: string;
}

export interface ReleaseYearGroup {
  key: string;
  year: number | null;
  label: string;
  entries: CatalogEntry[];
  totalInYear: number;
  completedInYear: number;
  inProgressInYear: number;
}

function formatYearNumber(year: number): string {
  if (year < 0) return `${Math.abs(year)} BC`;
  return String(year);
}

/**
 * Groups chronologically classified entries strictly by canonical Era so era dividers
 * never fragment across ascending or descending chronological order.
 */
export function groupEntriesByEra(
  filteredEntries: readonly CatalogEntry[],
  allCatalog: readonly CatalogEntry[],
  progressMap: ReadonlyMap<string, UserProgress>,
  ascending: boolean = true,
): EraGroup[] {
  const filteredByEra = new Map<EraId, CatalogEntry[]>();
  const totalsByEra = new Map<EraId, CatalogEntry[]>();

  for (const era of CANONICAL_ERAS) {
    filteredByEra.set(era.id, []);
    totalsByEra.set(era.id, []);
  }

  for (const entry of allCatalog) {
    if (isChronologicallyClassified(entry)) {
      totalsByEra.get(entry.eraId)?.push(entry);
    }
  }
  for (const entry of filteredEntries) {
    if (isChronologicallyClassified(entry)) {
      filteredByEra.get(entry.eraId)?.push(entry);
    }
  }

  const orderedEras = ascending
    ? [...CANONICAL_ERAS]
    : [...CANONICAL_ERAS].reverse();

  const groups: EraGroup[] = [];

  for (const era of orderedEras) {
    const entries = filteredByEra.get(era.id) ?? [];
    if (entries.length === 0) continue;

    entries.sort((a, b) => compareChronology(a, b, ascending));

    const allInEra = totalsByEra.get(era.id) ?? [];
    let completedInEra = 0;
    let inProgressInEra = 0;
    let minStart = Infinity;
    let maxStart = -Infinity;

    for (const item of allInEra) {
      const st = getEntryWatchStatus(item.id, progressMap);
      if (st === "completed") completedInEra++;
      else if (st === "in_progress") inProgressInEra++;
      if (item.startYear < minStart) minStart = item.startYear;
      if (item.startYear > maxStart) maxStart = item.startYear;
    }

    const spanLabel =
      minStart === Infinity
        ? ""
        : minStart === maxStart
          ? formatYearNumber(minStart)
          : `${formatYearNumber(minStart)} – ${formatYearNumber(maxStart)}`;

    groups.push({
      era,
      entries,
      totalInEra: allInEra.length,
      completedInEra,
      inProgressInEra,
      spanLabel,
    });
  }

  return groups;
}

/**
 * Returns entries without a confirmed numeric chronological position, ordered deterministically
 * by title without inventing chronological placement.
 */
export function getUnclassifiedChronologyEntries(
  filteredEntries: readonly CatalogEntry[],
): CatalogEntry[] {
  return filteredEntries
    .filter((entry) => !isChronologicallyClassified(entry))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

/**
 * Groups entries strictly by real-world release year for the Timeline's Release Order mode,
 * keeping release order completely independent of chronological placement.
 */
export function groupEntriesByReleaseYear(
  filteredEntries: readonly CatalogEntry[],
  allCatalog: readonly CatalogEntry[],
  progressMap: ReadonlyMap<string, UserProgress>,
  ascending: boolean = true,
): ReleaseYearGroup[] {
  const filteredByKey = new Map<string, CatalogEntry[]>();
  const totalsByKey = new Map<string, CatalogEntry[]>();
  const keyYearMap = new Map<string, number | null>();

  const keyFor = (entry: CatalogEntry) =>
    entry.releaseYear !== null ? String(entry.releaseYear) : "unknown";

  for (const entry of allCatalog) {
    const key = keyFor(entry);
    keyYearMap.set(key, entry.releaseYear);
    const list = totalsByKey.get(key) ?? [];
    list.push(entry);
    totalsByKey.set(key, list);
  }

  for (const entry of filteredEntries) {
    const key = keyFor(entry);
    keyYearMap.set(key, entry.releaseYear);
    const list = filteredByKey.get(key) ?? [];
    list.push(entry);
    filteredByKey.set(key, list);
  }

  const keys = [...filteredByKey.keys()].sort((a, b) => {
    const ya = keyYearMap.get(a) ?? null;
    const yb = keyYearMap.get(b) ?? null;
    if (ya === null && yb === null) return 0;
    if (ya === null) return 1;
    if (yb === null) return -1;
    return ascending ? ya - yb : yb - ya;
  });

  return keys.map((key) => {
    const year = keyYearMap.get(key) ?? null;
    const rawEntries = filteredByKey.get(key) ?? [];
    const entries = sortCatalogEntries(
      rawEntries,
      progressMap,
      ascending ? "release-asc" : "release-desc",
    );
    const allInYear = totalsByKey.get(key) ?? [];
    let completedInYear = 0;
    let inProgressInYear = 0;
    for (const item of allInYear) {
      const st = getEntryWatchStatus(item.id, progressMap);
      if (st === "completed") completedInYear++;
      else if (st === "in_progress") inProgressInYear++;
    }

    return {
      key,
      year,
      label: year !== null ? String(year) : "Release Year Unknown",
      entries,
      totalInYear: allInYear.length,
      completedInYear,
      inProgressInYear,
    };
  });
}

export interface EraProgressSummary {
  era: EraDefinition;
  total: number;
  completed: number;
  inProgress: number;
  percentage: number;
}

export interface DashboardStats {
  totalCount: number;
  completedCount: number;
  inProgressCount: number;
  unwatchedCount: number;
  favoriteCount: number;
  completionPercentage: number;
  continueWatching: { entry: CatalogEntry; progress: UserProgress }[];
  pinnedQueue: CatalogEntry[];
  upNext: CatalogEntry[];
  recentlyWatched: { entry: CatalogEntry; progress: UserProgress }[];
  undatedCompletedCount: number;
  upcomingEntries: CatalogEntry[];
  hasReleaseMetadata: boolean;
  eraSummaries: EraProgressSummary[];
}

export function calculateDashboardStats(
  catalog: readonly CatalogEntry[],
  progressMap: ReadonlyMap<string, UserProgress>,
  queue: readonly QueueItem[],
  options: { showSpeculativeEntries?: boolean } = {},
): DashboardStats {
  const showSpeculative = options.showSpeculativeEntries ?? false;
  const visibleCatalog = showSpeculative
    ? catalog
    : catalog.filter((entry) => getEffectiveReleaseStatus(entry) !== "speculative");

  let completedCount = 0;
  let inProgressCount = 0;
  let favoriteCount = 0;
  let undatedCompletedCount = 0;
  let hasReleaseMetadata = false;

  const continueWatching: { entry: CatalogEntry; progress: UserProgress }[] = [];
  const recentlyWatched: { entry: CatalogEntry; progress: UserProgress }[] = [];
  const upNext: CatalogEntry[] = [];
  const upcomingEntries: CatalogEntry[] = [];

  const eraBucket = new Map<
    EraId,
    { total: number; completed: number; inProgress: number }
  >();
  for (const era of CANONICAL_ERAS) {
    eraBucket.set(era.id, { total: 0, completed: 0, inProgress: 0 });
  }

  const catalogById = new Map(visibleCatalog.map((e) => [e.id, e]));

  for (const entry of visibleCatalog) {
    if (entry.releaseDate || entry.releaseYear !== null) {
      hasReleaseMetadata = true;
    }

    const relStatus = getEffectiveReleaseStatus(entry);
    if (relStatus === "confirmed_upcoming" || relStatus === "announced_tbd") {
      upcomingEntries.push(entry);
    }

    const bucket = eraBucket.get(entry.eraId);
    if (bucket) bucket.total++;

    const progress = progressMap.get(entry.id);
    if (progress?.isFavorite) favoriteCount++;

    const status = progress?.status ?? "not_started";
    if (status === "completed" && progress) {
      completedCount++;
      if (bucket) bucket.completed++;
      if (progress.completedAt) {
        recentlyWatched.push({ entry, progress });
      } else {
        undatedCompletedCount++;
      }
    } else if (status === "in_progress" && progress) {
      inProgressCount++;
      if (bucket) bucket.inProgress++;
      continueWatching.push({ entry, progress });
    } else if (upNext.length < 5) {
      upNext.push(entry);
    }
  }

  continueWatching.sort(
    (a, b) => Date.parse(b.progress.updatedAt) - Date.parse(a.progress.updatedAt),
  );

  recentlyWatched.sort((a, b) => {
    const ta = a.progress.completedAt ? Date.parse(a.progress.completedAt) : 0;
    const tb = b.progress.completedAt ? Date.parse(b.progress.completedAt) : 0;
    return tb - ta;
  });

  const pinnedQueue: CatalogEntry[] = [];
  for (const q of queue) {
    const match = catalogById.get(q.entryId);
    if (match) pinnedQueue.push(match);
  }

  const totalCount = visibleCatalog.length;
  const unwatchedCount = Math.max(0, totalCount - completedCount - inProgressCount);
  const completionPercentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const eraSummaries: EraProgressSummary[] = CANONICAL_ERAS.map((era) => {
    const b = eraBucket.get(era.id) ?? { total: 0, completed: 0, inProgress: 0 };
    return {
      era,
      total: b.total,
      completed: b.completed,
      inProgress: b.inProgress,
      percentage: b.total > 0 ? Math.round((b.completed / b.total) * 100) : 0,
    };
  });

  return {
    totalCount,
    completedCount,
    inProgressCount,
    unwatchedCount,
    favoriteCount,
    completionPercentage,
    continueWatching,
    pinnedQueue,
    upNext,
    recentlyWatched: recentlyWatched.slice(0, 5),
    undatedCompletedCount,
    upcomingEntries,
    hasReleaseMetadata,
    eraSummaries,
  };
}

export function countActiveFilters(filters: CatalogFilters): number {
  let count = 0;
  if (filters.search.trim()) count++;
  if (filters.status !== "all") count++;
  if (filters.eraId !== "all") count++;
  if (filters.universe !== "all") count++;
  if (filters.selectedTypes.length > 0) count++;
  if (filters.decade !== "all") count++;
  if (filters.favoritesOnly) count++;
  if (filters.releaseStatus !== "all") count++;
  if (filters.releaseYearFilter && filters.releaseYearFilter !== "all") count++;
  if (filters.releaseMedium && filters.releaseMedium !== "all") count++;
  if (filters.chronologyStatus && filters.chronologyStatus !== "all") count++;
  if (filters.phase && filters.phase !== "all") count++;
  if (filters.saga && filters.saga !== "all") count++;
  return count;
}
