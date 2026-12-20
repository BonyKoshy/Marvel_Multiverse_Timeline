export type MediaFormat =
  | "Film"
  | "TV Series"
  | "Animated Series"
  | "Animated Film"
  | "Animated Short"
  | "Short"
  | "Special"
  | "Digital"
  | "Comic";

export type EraId =
  | "ancient"
  | "wwii"
  | "foundations"
  | "1990s"
  | "pre-mcu-legacy"
  | "mcu-phase-one"
  | "mcu-phase-two"
  | "mcu-phase-three"
  | "multiverse-saga";

export interface EraDefinition {
  id: EraId;
  label: string;
  order: number;
}

export type ReleaseStatus =
  | "released"
  | "confirmed_upcoming"
  | "announced_tbd"
  | "speculative";

export type ReleaseDatePrecision = "exact" | "month" | "year" | "unknown";

export type ReleaseVerificationStatus =
  | "verified"
  | "cross_verified"
  | "estimated"
  | "announced"
  | "unknown"
  | "not_applicable";

export type ReleaseMediumType =
  | "theatrical"
  | "streaming"
  | "television"
  | "special"
  | "digital"
  | "home_media"
  | "print_comic"
  | "digital_comic"
  | "other";

export type UniverseGroup =
  | "sacred-timeline"
  | "divergent"
  | "alternate-reality"
  | "multiverse";

export interface UniverseDefinition {
  id: string;
  label: string;
  group: UniverseGroup;
}

export interface ReleaseDateMetadata {
  /** ISO 8601 string matching releaseDateType precision: YYYY-MM-DD | YYYY-MM | YYYY | null */
  readonly releaseDate: string | null;
  readonly releaseDateType?: ReleaseDatePrecision;
  readonly releaseYear: number | null;
  readonly releaseRegion?: string | null;
  readonly releaseType?: ReleaseMediumType | null;
  readonly releaseDateSource?: string | null;
  readonly secondarySource?: string | null;
  readonly sourceUrl?: string | null;
  readonly verificationStatus?: ReleaseVerificationStatus;
  readonly researchNotes?: string;
}

/**
 * Immutable catalog metadata for a single canonical Marvel entry.
 * Unavailable or unverified metadata is represented explicitly as `null`.
 */
export interface CatalogEntry extends ReleaseDateMetadata {
  readonly id: string;
  readonly externalCatalogId?: string;
  readonly legacyTitles?: readonly string[];
  readonly title: string;
  readonly description: string | null;
  readonly type: MediaFormat;
  readonly eraId: EraId;
  readonly eraLabel: string;
  readonly phase: string | null;
  readonly saga: string | null;
  readonly universe: string;
  readonly yearLabel: string;
  readonly startYear: number;
  readonly chronologyOrder: number | null;
  readonly releaseStatus?: ReleaseStatus;
  readonly totalEpisodes: number | null;
  readonly runtimeMinutes: number | null;
  readonly posterUrl: string | null;
  readonly tags?: readonly string[];
  readonly timelineNote?: string;
  readonly isCustom?: boolean;
}

/** User-created custom entry stored persistently inside IndexedDB (`customEntries` table). */
export interface CustomCatalogEntry extends CatalogEntry {
  readonly isCustom: true;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function isCustomCatalogEntry(
  entry: CatalogEntry,
): entry is CustomCatalogEntry {
  return entry.isCustom === true;
}
