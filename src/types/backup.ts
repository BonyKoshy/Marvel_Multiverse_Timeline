import type { CustomCatalogEntry } from "./catalog";
import type {
  QueueItem,
  UserPreferences,
  UserProgress,
  ViewingEvent,
} from "./progress";

export const BACKUP_SCHEMA_VERSION = 3 as const;
export const SUPPORTED_BACKUP_VERSIONS = [2, 3] as const;
export const BACKUP_APP_NAME = "marvel-multiverse-tracker" as const;
export const BACKUP_APP_VERSION = "2.0.0-alpha.1" as const;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export interface BackupIntegrityMetadata {
  progressCount: number;
  customEntryCount: number;
  viewingEventCount: number;
  queueCount: number;
  digest: string;
}

export interface BackupPayload {
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  appName: typeof BACKUP_APP_NAME;
  appVersion: string;
  databaseSchemaVersion: number;
  entryCountSnapshot: number;
  catalogReference: {
    builtInEntryCount: number;
    totalCatalogEntries: number;
    customEntryCount: number;
  };
  progress: UserProgress[];
  customEntries: CustomCatalogEntry[];
  viewingEvents: ViewingEvent[];
  queue: QueueItem[];
  preferences: Omit<UserPreferences, "id">;
  unmappedLegacyKeys?: string[];
  integrity: BackupIntegrityMetadata;
}

export type RestoreMode = "merge" | "replace";

export interface BackupPreviewResult {
  ok: boolean;
  mode: RestoreMode;
  sourceSchemaVersion?: number;
  exportedAt?: string;
  error?: string;
  duplicatesDetected: string[];
  skippedUnknownIds: string[];
  collidingCustomIds: string[];
  willReplaceExistingCount: number;
  incomingCounts: {
    progress: number;
    customEntries: number;
    viewingEvents: number;
    queue: number;
  };
  mergeSummary?: {
    newProgressCount: number;
    updatedProgressCount: number;
    conflictFieldCount: number;
    newCustomEntriesCount: number;
    newViewingEventsCount: number;
    newQueueItemsCount: number;
    preferencesWillUpdate: boolean;
  };
}

export interface RestoreResult {
  ok: boolean;
  mode: RestoreMode;
  sourceSchemaVersion?: number;
  importedProgressCount: number;
  importedCustomEntriesCount: number;
  importedViewingEventsCount: number;
  importedQueueCount: number;
  conflictsResolvedCount: number;
  skippedUnknownIds: string[];
  collidingCustomIds: string[];
  preferencesUpdated: boolean;
  verifiedPostWrite: boolean;
  error?: string;
}
