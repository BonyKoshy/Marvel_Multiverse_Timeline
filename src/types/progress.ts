import type { ThemePreference } from "./theme";

export type WatchStatus = "not_started" | "in_progress" | "completed";
export type ViewMode = "list" | "compact" | "detailed";

interface UserProgressBase {
  entryId: string;
  updatedAt: string;
  episodesCompleted?: number | null;
  unitProgressNote?: string | null;
  rating?: number | null;
  isFavorite?: boolean;
  notes?: string | null;
}

export interface NotStartedProgress extends UserProgressBase {
  status: "not_started";
  completedAt: null;
}

export interface InProgressProgress extends UserProgressBase {
  status: "in_progress";
  completedAt: null;
}

export interface CompletedProgress extends UserProgressBase {
  status: "completed";
  /** Null when migrated from legacy localStorage where completion dates were not stored. */
  completedAt: string | null;
}

/** Discriminated union representing user-specific viewing state for a catalog entry. */
export type UserProgress =
  | NotStartedProgress
  | InProgressProgress
  | CompletedProgress;

export type ViewingEventType = "watched" | "rewatched" | "unwatched";
export type ViewingEventSource = "user_action" | "migration" | "backup_restore";

/** Immutable append-only viewing activity record. Never fabricated on migration. */
export interface ViewingEvent {
  id: string;
  contentId: string;
  eventType: ViewingEventType;
  occurredAt: string;
  createdAt: string;
  source: ViewingEventSource;
}

export interface QueueItem {
  entryId: string;
  addedAt: string;
  position: number;
}

export interface UserPreferences {
  id: "singleton";
  theme: ThemePreference;
  defaultViewMode: ViewMode;
  showRankLabels: boolean;
  celebrationEffects: boolean;
  showSpeculativeEntries: boolean;
  updatedAt: string;
}

export interface MigrationReport {
  completed: boolean;
  status: "skipped" | "completed" | "partial" | "failed";
  migratedAt: string;
  totalLegacyKeys: number;
  migratedCount: number;
  skippedCount: number;
  failedCount: number;
  duplicateCount: number;
  unmappedLegacyKeys: string[];
  themeMigrated: ThemePreference | null;
  analyticsCollapsedDetected?: boolean;
  error?: string;
}

export interface SchemaMigrationRecord {
  fromVersion: number;
  toVersion: number;
  migratedAt: string;
  status: "initialized" | "upgraded" | "verified" | "failed";
  verifiedRecordCounts: {
    progress: number;
    customEntries: number;
    viewingEvents: number;
    queue: number;
    preferences: number;
  };
  orphanedEntryIds: string[];
  error?: string;
}

export interface OrphanedProgressRecord {
  entryId: string;
  sourceTable: "progress" | "queue";
  suggestedEntryId?: string;
  suggestedTitle?: string;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}
