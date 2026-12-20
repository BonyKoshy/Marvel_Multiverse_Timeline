import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useTheme } from "@/app/ThemeProvider";
import { showErrorToast } from "@/components/ui/toastHelpers";
import {
  CATALOG,
  CATALOG_BY_ID,
  validateCatalogEntries,
} from "@/data/catalog";
import { compareChronology } from "@/domain/selectors";
import {
  DataValidationError,
  addToQueue,
  buildBackupIntegrity,
  buildProgressRecord,
  bulkSetViewingStatus,
  createCustomEntry,
  createDefaultPreferences,
  db,
  deleteCustomEntry,
  exportBackupPayload,
  getUserPreferences,
  previewBackupRestore,
  reconcileOrphanedProgressRecord,
  recordRewatch,
  removeFromQueue,
  resetAllViewingData,
  restoreBackupPayload,
  runLegacyMigration,
  setViewingStatus,
  toggleFavorite,
  updateCustomEntry,
  updateEntryNotes,
  updateEpisodeProgress,
  updatePersonalRating,
  updateUserPreferences,
  updateWatchDate,
  verifyAndRecordDatabaseIntegrity,
  verifyDatabaseAvailable,
  type CreateCustomEntryInput,
  type ExportResult,
  type IntegrityVerificationResult,
} from "@/db";
import {
  BACKUP_APP_NAME,
  BACKUP_APP_VERSION,
  BACKUP_SCHEMA_VERSION,
  type BackupPayload,
  type BackupPreviewResult,
  type RestoreMode,
  type RestoreResult,
} from "@/types/backup";
import type { CatalogEntry, CustomCatalogEntry } from "@/types/catalog";
import type {
  MigrationReport,
  OrphanedProgressRecord,
  QueueItem,
  SchemaMigrationRecord,
  UserPreferences,
  UserProgress,
  ViewingEvent,
  WatchStatus,
} from "@/types/progress";

const MIGRATION_BANNER_DISMISSED_KEY = "marvel-tracker-migration-banner-dismissed";

function formatPersistenceError(err: unknown, actionLabel: string): string {
  if (err instanceof DataValidationError) {
    return `${actionLabel}: ${err.message}`;
  }
  if (err instanceof Error) {
    if (err.name === "QuotaExceededError") {
      return `${actionLabel}: Browser storage quota exceeded. Export a backup and free local space.`;
    }
    return `${actionLabel}: ${err.message}`;
  }
  return `${actionLabel}: Unexpected storage error.`;
}

export interface CatalogDataContextValue {
  catalog: readonly CatalogEntry[];
  catalogById: ReadonlyMap<string, CatalogEntry>;
  customEntries: readonly CustomCatalogEntry[];
  viewingEvents: readonly ViewingEvent[];
  orphanedRecords: readonly OrphanedProgressRecord[];
  schemaRecord: SchemaMigrationRecord | null;
  totalCount: number;
  progressMap: ReadonlyMap<string, UserProgress>;
  completedCount: number;
  inProgressCount: number;
  favoriteCount: number;
  queue: readonly QueueItem[];
  preferences: UserPreferences;
  isLoading: boolean;
  storageAvailable: boolean;
  error: string | null;
  clearError: () => void;
  migrationReport: MigrationReport | null;
  showMigrationBanner: boolean;
  dismissMigrationBanner: () => void;
  setEntryStatus: (entryId: string, status: WatchStatus) => Promise<boolean>;
  logRewatch: (entryId: string, occurredAt?: string) => Promise<boolean>;
  updateEpisodes: (
    entryId: string,
    updates: {
      episodesCompleted?: number | null;
      unitProgressNote?: string | null;
      status?: WatchStatus;
    },
  ) => Promise<boolean>;
  setEntryRating: (entryId: string, rating: number | null) => Promise<boolean>;
  toggleEntryFavorite: (entryId: string, value?: boolean) => Promise<boolean>;
  setEntryNotes: (entryId: string, notes: string | null) => Promise<boolean>;
  setEntryWatchDate: (entryId: string, completedAt: string | null) => Promise<boolean>;
  bulkUpdateStatus: (entryIds: readonly string[], status: WatchStatus) => Promise<number>;
  resetProgress: () => Promise<boolean>;
  pinToQueue: (entryId: string) => Promise<boolean>;
  unpinFromQueue: (entryId: string) => Promise<boolean>;
  updatePreferences: (
    patch: Partial<Omit<UserPreferences, "id" | "updatedAt">>,
  ) => Promise<boolean>;
  addCustomEntry: (input: CreateCustomEntryInput) => Promise<CustomCatalogEntry | null>;
  editCustomEntry: (
    id: string,
    patch: Partial<Omit<CreateCustomEntryInput, "id">>,
  ) => Promise<CustomCatalogEntry | null>;
  removeCustomEntry: (id: string) => Promise<boolean>;
  reconcileOrphan: (oldEntryId: string, targetEntryId: string) => Promise<boolean>;
  runIntegrityAudit: () => Promise<IntegrityVerificationResult | null>;
  exportBackup: () => Promise<ExportResult>;
  previewBackup: (rawJson: string, mode: RestoreMode) => Promise<BackupPreviewResult>;
  validateAndRestoreBackup: (
    rawJson: string,
    mode: RestoreMode,
  ) => Promise<RestoreResult>;
}

const CatalogDataContext = createContext<CatalogDataContextValue | null>(null);

export function CatalogDataProvider({ children }: { children: ReactNode }) {
  const { theme, setTheme } = useTheme();
  const [isInitializing, setIsInitializing] = useState(true);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationReport, setMigrationReport] = useState<MigrationReport | null>(
    null,
  );
  const [schemaRecord, setSchemaRecord] = useState<SchemaMigrationRecord | null>(
    null,
  );
  const [orphanedRecords, setOrphanedRecords] = useState<
    OrphanedProgressRecord[]
  >([]);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MIGRATION_BANNER_DISMISSED_KEY) === "true";
    } catch {
      return false;
    }
  });

  // In-memory fallback state if IndexedDB is unavailable in restricted contexts.
  const [memoryProgress, setMemoryProgress] = useState<UserProgress[]>([]);
  const [memoryCustomEntries, setMemoryCustomEntries] = useState<CustomCatalogEntry[]>([]);
  const [memoryEvents, setMemoryEvents] = useState<ViewingEvent[]>([]);
  const [memoryQueue, setMemoryQueue] = useState<QueueItem[]>([]);
  const [memoryPrefs, setMemoryPrefs] = useState<UserPreferences>(() =>
    createDefaultPreferences(theme),
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const validation = validateCatalogEntries(CATALOG);
        if (!validation.valid) {
          throw new Error(`Catalog validation failed: ${validation.errors[0]}`);
        }

        const available = await verifyDatabaseAvailable(db);
        if (!active) return;

        if (!available) {
          setStorageAvailable(false);
          setError(
            "IndexedDB is unavailable in this browser context. Using temporary in-memory storage.",
          );
          setIsInitializing(false);
          return;
        }

        const report = await runLegacyMigration({ db });
        const prefs = await getUserPreferences(db);
        const integrity = await verifyAndRecordDatabaseIntegrity(db);
        if (!active) return;

        setMigrationReport(report);
        setSchemaRecord(integrity.record);
        setOrphanedRecords(integrity.orphans);

        if (!integrity.valid && integrity.validationErrors.length > 0) {
          setError(
            `Database integrity warning: ${integrity.validationErrors[0]}`,
          );
        }

        if (prefs.theme !== theme) {
          setTheme(prefs.theme);
        }
      } catch (err) {
        if (!active) return;
        setStorageAvailable(false);
        setError(
          err instanceof Error
            ? err.message
            : "Failed to initialize persistent viewing storage.",
        );
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
    // Run initialization strictly once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const liveProgress = useLiveQuery(
    async () => (storageAvailable ? db.progress.toArray() : []),
    [storageAvailable],
  );
  const liveCustomEntries = useLiveQuery(
    async () => (storageAvailable ? db.customEntries.toArray() : []),
    [storageAvailable],
  );
  const liveViewingEvents = useLiveQuery(
    async () =>
      storageAvailable ? db.viewingEvents.orderBy("occurredAt").reverse().toArray() : [],
    [storageAvailable],
  );
  const liveQueue = useLiveQuery(
    async () => (storageAvailable ? db.queue.orderBy("position").toArray() : []),
    [storageAvailable],
  );
  const livePrefs = useLiveQuery(
    async () => (storageAvailable ? db.preferences.get("singleton") : undefined),
    [storageAvailable],
  );

  // Sync authoritative theme changes outward; update Dexie when TopBar calls ThemeProvider.setTheme
  useEffect(() => {
    if (isInitializing || !storageAvailable || !livePrefs) return;
    if (livePrefs.theme !== theme) {
      void updateUserPreferences({ theme }, db).catch((err) => {
        const msg = formatPersistenceError(err, "Failed to save theme preference");
        setError(msg);
        showErrorToast("Theme preference not saved", msg);
      });
    }
  }, [isInitializing, storageAvailable, livePrefs, theme]);

  const customEntries = useMemo(
    () => (storageAvailable ? (liveCustomEntries ?? []) : memoryCustomEntries),
    [storageAvailable, liveCustomEntries, memoryCustomEntries],
  );

  const catalog = useMemo<readonly CatalogEntry[]>(() => {
    if (customEntries.length === 0) return CATALOG;
    return [...CATALOG, ...customEntries].sort((a, b) =>
      compareChronology(a, b, true),
    );
  }, [customEntries]);

  const catalogById = useMemo(() => {
    if (customEntries.length === 0) return CATALOG_BY_ID;
    return new Map(catalog.map((entry) => [entry.id, entry]));
  }, [catalog, customEntries.length]);

  const progressList = useMemo(
    () => (storageAvailable ? (liveProgress ?? []) : memoryProgress),
    [storageAvailable, liveProgress, memoryProgress],
  );

  const viewingEvents = useMemo(
    () => (storageAvailable ? (liveViewingEvents ?? []) : memoryEvents),
    [storageAvailable, liveViewingEvents, memoryEvents],
  );

  const queue = useMemo(
    () => (storageAvailable ? (liveQueue ?? []) : memoryQueue),
    [storageAvailable, liveQueue, memoryQueue],
  );

  const preferences = useMemo(
    () =>
      storageAvailable
        ? (livePrefs ?? createDefaultPreferences(theme))
        : memoryPrefs,
    [storageAvailable, livePrefs, memoryPrefs, theme],
  );

  const progressMap = useMemo(() => {
    const map = new Map<string, UserProgress>();
    for (const row of progressList) {
      if (catalogById.has(row.entryId)) {
        map.set(row.entryId, row);
      }
    }
    return map;
  }, [progressList, catalogById]);

  const { completedCount, inProgressCount, favoriteCount } = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let favorites = 0;
    for (const row of progressMap.values()) {
      if (row.status === "completed") completed++;
      else if (row.status === "in_progress") inProgress++;
      if (row.isFavorite) favorites++;
    }
    return {
      completedCount: completed,
      inProgressCount: inProgress,
      favoriteCount: favorites,
    };
  }, [progressMap]);

  const dismissMigrationBanner = useCallback(() => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(MIGRATION_BANNER_DISMISSED_KEY, "true");
    } catch {
      // Ignore storage write errors.
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const showMigrationBanner = useMemo(() => {
    if (bannerDismissed || !migrationReport) return false;
    return (
      migrationReport.migratedCount > 0 ||
      migrationReport.status === "partial" ||
      migrationReport.status === "failed"
    );
  }, [bannerDismissed, migrationReport]);

  const reportWriteFailure = useCallback((err: unknown, actionLabel: string) => {
    const msg = formatPersistenceError(err, actionLabel);
    setError(msg);
    showErrorToast("Save failed", msg);
  }, []);

  const setEntryStatus = useCallback(
    async (entryId: string, status: WatchStatus): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await setViewingStatus(entryId, status, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        const nowIso = new Date().toISOString();
        setMemoryProgress((prev) => {
          const existing = prev.find((p) => p.entryId === entryId);
          const nextRow = buildProgressRecord(entryId, status, existing, {}, nowIso);
          return [...prev.filter((p) => p.entryId !== entryId), nextRow];
        });
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to update viewing status");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const logRewatch = useCallback(
    async (entryId: string, occurredAt?: string): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await recordRewatch(entryId, occurredAt, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        const nowIso = new Date().toISOString();
        const ts = occurredAt ?? nowIso;
        setMemoryProgress((prev) => {
          const existing = prev.find((p) => p.entryId === entryId);
          const nextRow = buildProgressRecord(
            entryId,
            "completed",
            existing,
            { completedAt: ts },
            nowIso,
          );
          return [...prev.filter((p) => p.entryId !== entryId), nextRow];
        });
        setMemoryEvents((prev) => [
          {
            id: `evt-mem-${Date.now()}`,
            contentId: entryId,
            eventType: "rewatched",
            occurredAt: ts,
            createdAt: nowIso,
            source: "user_action",
          },
          ...prev,
        ]);
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to record rewatch");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const updateEpisodes = useCallback(
    async (
      entryId: string,
      updates: {
        episodesCompleted?: number | null;
        unitProgressNote?: string | null;
        status?: WatchStatus;
      },
    ): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await updateEpisodeProgress(entryId, updates, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        const nowIso = new Date().toISOString();
        setMemoryProgress((prev) => {
          const existing = prev.find((p) => p.entryId === entryId);
          const nextStatus =
            updates.status ??
            (existing?.status === "completed" ? "completed" : "in_progress");
          const nextRow = buildProgressRecord(
            entryId,
            nextStatus,
            existing,
            {
              episodesCompleted: updates.episodesCompleted,
              unitProgressNote: updates.unitProgressNote,
            },
            nowIso,
          );
          return [...prev.filter((p) => p.entryId !== entryId), nextRow];
        });
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to update episode progress");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const setEntryRating = useCallback(
    async (entryId: string, rating: number | null): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await updatePersonalRating(entryId, rating, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        const nowIso = new Date().toISOString();
        setMemoryProgress((prev) => {
          const existing = prev.find((p) => p.entryId === entryId);
          const nextRow = buildProgressRecord(
            entryId,
            existing?.status ?? "not_started",
            existing,
            { rating },
            nowIso,
          );
          return [...prev.filter((p) => p.entryId !== entryId), nextRow];
        });
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to save rating");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const toggleEntryFavorite = useCallback(
    async (entryId: string, value?: boolean): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await toggleFavorite(entryId, value, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        const nowIso = new Date().toISOString();
        setMemoryProgress((prev) => {
          const existing = prev.find((p) => p.entryId === entryId);
          const isFavorite =
            value !== undefined ? value : !(existing?.isFavorite ?? false);
          const nextRow = buildProgressRecord(
            entryId,
            existing?.status ?? "not_started",
            existing,
            { isFavorite },
            nowIso,
          );
          return [...prev.filter((p) => p.entryId !== entryId), nextRow];
        });
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to update favorite status");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const setEntryNotes = useCallback(
    async (entryId: string, notes: string | null): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await updateEntryNotes(entryId, notes, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        const nowIso = new Date().toISOString();
        setMemoryProgress((prev) => {
          const existing = prev.find((p) => p.entryId === entryId);
          const nextRow = buildProgressRecord(
            entryId,
            existing?.status ?? "not_started",
            existing,
            { notes },
            nowIso,
          );
          return [...prev.filter((p) => p.entryId !== entryId), nextRow];
        });
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to save viewing notes");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const setEntryWatchDate = useCallback(
    async (entryId: string, completedAt: string | null): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await updateWatchDate(entryId, completedAt, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        const nowIso = new Date().toISOString();
        setMemoryProgress((prev) => {
          const existing = prev.find((p) => p.entryId === entryId);
          const nextRow = buildProgressRecord(
            entryId,
            "completed",
            existing,
            { completedAt },
            nowIso,
          );
          return [...prev.filter((p) => p.entryId !== entryId), nextRow];
        });
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to save watch date");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const bulkUpdateStatus = useCallback(
    async (entryIds: readonly string[], status: WatchStatus): Promise<number> => {
      try {
        if (storageAvailable) {
          return await bulkSetViewingStatus(entryIds, status, db);
        }
        for (const id of entryIds) {
          await setEntryStatus(id, status);
        }
        return entryIds.length;
      } catch (err) {
        reportWriteFailure(err, "Failed to apply bulk watch update");
        return -1;
      }
    },
    [storageAvailable, setEntryStatus, reportWriteFailure],
  );

  const resetProgress = useCallback(async (): Promise<boolean> => {
    try {
      if (storageAvailable) {
        await resetAllViewingData(db);
        return true;
      }
      setMemoryProgress([]);
      setMemoryQueue([]);
      return true;
    } catch (err) {
      reportWriteFailure(err, "Failed to reset viewing progress");
      return false;
    }
  }, [storageAvailable, reportWriteFailure]);

  const pinToQueue = useCallback(
    async (entryId: string): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await addToQueue(entryId, db);
          return true;
        }
        if (!catalogById.has(entryId)) {
          throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
        }
        setMemoryQueue((prev) =>
          prev.some((q) => q.entryId === entryId)
            ? prev
            : [
                ...prev,
                {
                  entryId,
                  addedAt: new Date().toISOString(),
                  position: prev.length,
                },
              ],
        );
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to pin entry to Up Next queue");
        return false;
      }
    },
    [storageAvailable, catalogById, reportWriteFailure],
  );

  const unpinFromQueue = useCallback(
    async (entryId: string): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await removeFromQueue(entryId, db);
          return true;
        }
        setMemoryQueue((prev) => prev.filter((q) => q.entryId !== entryId));
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to remove entry from Up Next queue");
        return false;
      }
    },
    [storageAvailable, reportWriteFailure],
  );

  const updatePreferences = useCallback(
    async (
      patch: Partial<Omit<UserPreferences, "id" | "updatedAt">>,
    ): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await updateUserPreferences(patch, db);
          if (patch.theme) {
            setTheme(patch.theme);
          }
          return true;
        }
        if (patch.theme) {
          setTheme(patch.theme);
        }
        setMemoryPrefs((prev) => ({
          ...prev,
          ...patch,
          updatedAt: new Date().toISOString(),
        }));
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to update preferences");
        return false;
      }
    },
    [storageAvailable, setTheme, reportWriteFailure],
  );

  const addCustomEntry = useCallback(
    async (input: CreateCustomEntryInput): Promise<CustomCatalogEntry | null> => {
      try {
        if (storageAvailable) {
          const created = await createCustomEntry(input, db);
          const integrity = await verifyAndRecordDatabaseIntegrity(db);
          setSchemaRecord(integrity.record);
          return created;
        }
        throw new Error("Custom entry creation requires IndexedDB storage.");
      } catch (err) {
        reportWriteFailure(err, "Failed to create custom entry");
        return null;
      }
    },
    [storageAvailable, reportWriteFailure],
  );

  const editCustomEntry = useCallback(
    async (
      id: string,
      patch: Partial<Omit<CreateCustomEntryInput, "id">>,
    ): Promise<CustomCatalogEntry | null> => {
      try {
        if (storageAvailable) {
          return await updateCustomEntry(id, patch, db);
        }
        throw new Error("Custom entry updates require IndexedDB storage.");
      } catch (err) {
        reportWriteFailure(err, "Failed to update custom entry");
        return null;
      }
    },
    [storageAvailable, reportWriteFailure],
  );

  const removeCustomEntry = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        if (storageAvailable) {
          await deleteCustomEntry(id, {}, db);
          return true;
        }
        setMemoryCustomEntries((prev) => prev.filter((c) => c.id !== id));
        return true;
      } catch (err) {
        reportWriteFailure(err, "Failed to delete custom entry");
        return false;
      }
    },
    [storageAvailable, reportWriteFailure],
  );

  const reconcileOrphan = useCallback(
    async (oldEntryId: string, targetEntryId: string): Promise<boolean> => {
      try {
        if (!storageAvailable) return false;
        const ok = await reconcileOrphanedProgressRecord(
          oldEntryId,
          targetEntryId,
          db,
        );
        const integrity = await verifyAndRecordDatabaseIntegrity(db);
        setSchemaRecord(integrity.record);
        setOrphanedRecords(integrity.orphans);
        return ok;
      } catch (err) {
        reportWriteFailure(err, "Failed to reconcile orphaned record");
        return false;
      }
    },
    [storageAvailable, reportWriteFailure],
  );

  const runIntegrityAudit = useCallback(async () => {
    try {
      if (!storageAvailable) return null;
      const result = await verifyAndRecordDatabaseIntegrity(db);
      setSchemaRecord(result.record);
      setOrphanedRecords(result.orphans);
      return result;
    } catch (err) {
      reportWriteFailure(err, "Database integrity check failed");
      return null;
    }
  }, [storageAvailable, reportWriteFailure]);

  const exportBackup = useCallback(async (): Promise<ExportResult> => {
    if (storageAvailable) {
      return exportBackupPayload(db);
    }
    const nowIso = new Date().toISOString();
    const { id: _omitted, ...prefsBody } = memoryPrefs;
    void _omitted;
    const integrity = buildBackupIntegrity({
      progress: memoryProgress,
      customEntries: memoryCustomEntries,
      viewingEvents: memoryEvents,
      queue: memoryQueue,
    });
    const payload: BackupPayload = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: nowIso,
      appName: BACKUP_APP_NAME,
      appVersion: BACKUP_APP_VERSION,
      databaseSchemaVersion: 2,
      entryCountSnapshot: CATALOG.length + memoryCustomEntries.length,
      catalogReference: {
        builtInEntryCount: CATALOG.length,
        totalCatalogEntries: CATALOG.length + memoryCustomEntries.length,
        customEntryCount: memoryCustomEntries.length,
      },
      progress: memoryProgress,
      customEntries: memoryCustomEntries,
      viewingEvents: memoryEvents,
      queue: memoryQueue,
      preferences: prefsBody,
      integrity,
    };
    return {
      payload,
      json: JSON.stringify(payload, null, 2),
      filename: `marvel-viewing-manager-backup-v${BACKUP_SCHEMA_VERSION}-${nowIso.slice(0, 10)}.json`,
    };
  }, [
    storageAvailable,
    memoryPrefs,
    memoryProgress,
    memoryCustomEntries,
    memoryEvents,
    memoryQueue,
  ]);

  const previewBackup = useCallback(
    async (rawJson: string, mode: RestoreMode): Promise<BackupPreviewResult> => {
      return previewBackupRestore(rawJson, mode, db);
    },
    [],
  );

  const validateAndRestoreBackup = useCallback(
    async (rawJson: string, mode: RestoreMode): Promise<RestoreResult> => {
      if (storageAvailable) {
        const result = await restoreBackupPayload(rawJson, mode, db);
        if (result.ok) {
          const prefs = await getUserPreferences(db);
          setTheme(prefs.theme);
          const integrity = await verifyAndRecordDatabaseIntegrity(db);
          setSchemaRecord(integrity.record);
          setOrphanedRecords(integrity.orphans);
        }
        return result;
      }

      const preview = await previewBackupRestore(rawJson, mode, db);
      return {
        ok: false,
        mode,
        importedProgressCount: 0,
        importedCustomEntriesCount: 0,
        importedViewingEventsCount: 0,
        importedQueueCount: 0,
        conflictsResolvedCount: 0,
        skippedUnknownIds: preview.skippedUnknownIds,
        collidingCustomIds: preview.collidingCustomIds,
        preferencesUpdated: false,
        verifiedPostWrite: false,
        error: preview.error ?? "IndexedDB storage unavailable for backup restoration.",
      };
    },
    [storageAvailable, setTheme],
  );

  const isLoading =
    isInitializing ||
    (storageAvailable &&
      (liveProgress === undefined ||
        liveCustomEntries === undefined ||
        liveViewingEvents === undefined ||
        liveQueue === undefined ||
        livePrefs === undefined));

  const value = useMemo<CatalogDataContextValue>(
    () => ({
      catalog,
      catalogById,
      customEntries,
      viewingEvents,
      orphanedRecords,
      schemaRecord,
      totalCount: catalog.length,
      progressMap,
      completedCount,
      inProgressCount,
      favoriteCount,
      queue,
      preferences,
      isLoading,
      storageAvailable,
      error,
      clearError,
      migrationReport,
      showMigrationBanner,
      dismissMigrationBanner,
      setEntryStatus,
      logRewatch,
      updateEpisodes,
      setEntryRating,
      toggleEntryFavorite,
      setEntryNotes,
      setEntryWatchDate,
      bulkUpdateStatus,
      resetProgress,
      pinToQueue,
      unpinFromQueue,
      updatePreferences,
      addCustomEntry,
      editCustomEntry,
      removeCustomEntry,
      reconcileOrphan,
      runIntegrityAudit,
      exportBackup,
      previewBackup,
      validateAndRestoreBackup,
    }),
    [
      catalog,
      catalogById,
      customEntries,
      viewingEvents,
      orphanedRecords,
      schemaRecord,
      progressMap,
      completedCount,
      inProgressCount,
      favoriteCount,
      queue,
      preferences,
      isLoading,
      storageAvailable,
      error,
      clearError,
      migrationReport,
      showMigrationBanner,
      dismissMigrationBanner,
      setEntryStatus,
      logRewatch,
      updateEpisodes,
      setEntryRating,
      toggleEntryFavorite,
      setEntryNotes,
      setEntryWatchDate,
      bulkUpdateStatus,
      resetProgress,
      pinToQueue,
      unpinFromQueue,
      updatePreferences,
      addCustomEntry,
      editCustomEntry,
      removeCustomEntry,
      reconcileOrphan,
      runIntegrityAudit,
      exportBackup,
      previewBackup,
      validateAndRestoreBackup,
    ],
  );

  return (
    <CatalogDataContext.Provider value={value}>
      {children}
    </CatalogDataContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCatalogData(): CatalogDataContextValue {
  const ctx = useContext(CatalogDataContext);
  if (!ctx) {
    throw new Error("useCatalogData must be used within a CatalogDataProvider");
  }
  return ctx;
}
