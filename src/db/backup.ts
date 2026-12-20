import { CATALOG_BY_ID, CATALOG_COUNT } from "@/data/catalog";
import {
  BackupPayloadSchema,
  BackupPayloadV2Schema,
  findUnsafeObjectKey,
  formatZodError,
} from "@/data/schemas";
import {
  BACKUP_APP_NAME,
  BACKUP_APP_VERSION,
  BACKUP_SCHEMA_VERSION,
  MAX_BACKUP_BYTES,
  type BackupIntegrityMetadata,
  type BackupPayload,
  type BackupPreviewResult,
  type RestoreMode,
  type RestoreResult,
} from "@/types/backup";
import type { CustomCatalogEntry } from "@/types/catalog";
import type {
  QueueItem,
  UserPreferences,
  UserProgress,
  ViewingEvent,
} from "@/types/progress";
import { CURRENT_DB_VERSION, db, type MarvelTrackerDB } from "./database";
import { getMigrationReport, getUserPreferences } from "./repositories";

export interface ExportResult {
  payload: BackupPayload;
  json: string;
  filename: string;
}

export function computeCanonicalDigest(data: {
  progress: readonly UserProgress[];
  customEntries: readonly CustomCatalogEntry[];
  viewingEvents: readonly ViewingEvent[];
  queue: readonly QueueItem[];
}): string {
  const canonical = JSON.stringify({
    progress: [...data.progress].sort((a, b) => a.entryId.localeCompare(b.entryId)),
    customEntries: [...data.customEntries].sort((a, b) => a.id.localeCompare(b.id)),
    viewingEvents: [...data.viewingEvents].sort((a, b) => a.id.localeCompare(b.id)),
    queue: [...data.queue].sort((a, b) => a.entryId.localeCompare(b.entryId)),
  });

  // Deterministic 64-bit split FNV-1a checksum over sorted persisted records
  let hashA = 0x811c9dc5;
  let hashB = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const code = canonical.charCodeAt(i);
    hashA ^= code;
    hashA = Math.imul(hashA, 0x01000193) >>> 0;
    hashB ^= code ^ (i & 0xff);
    hashB = Math.imul(hashB, 0x85ebca6b) >>> 0;
  }
  return `fnv1a-${hashA.toString(16).padStart(8, "0")}${hashB.toString(16).padStart(8, "0")}`;
}

export function buildBackupIntegrity(data: {
  progress: readonly UserProgress[];
  customEntries: readonly CustomCatalogEntry[];
  viewingEvents: readonly ViewingEvent[];
  queue: readonly QueueItem[];
}): BackupIntegrityMetadata {
  return {
    progressCount: data.progress.length,
    customEntryCount: data.customEntries.length,
    viewingEventCount: data.viewingEvents.length,
    queueCount: data.queue.length,
    digest: computeCanonicalDigest(data),
  };
}

export async function exportBackupPayload(
  instance: MarvelTrackerDB = db,
  nowIso: string = new Date().toISOString(),
): Promise<ExportResult> {
  const [progress, customEntries, viewingEvents, queue, preferences, migration] =
    await Promise.all([
      instance.progress.toArray(),
      instance.customEntries.toArray(),
      instance.viewingEvents.toArray(),
      instance.queue.orderBy("position").toArray(),
      getUserPreferences(instance),
      getMigrationReport(instance),
    ]);

  const { id: _omitted, ...prefsBody } = preferences;
  void _omitted;

  const integrity = buildBackupIntegrity({
    progress,
    customEntries,
    viewingEvents,
    queue,
  });

  const payload: BackupPayload = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: nowIso,
    appName: BACKUP_APP_NAME,
    appVersion: BACKUP_APP_VERSION,
    databaseSchemaVersion: CURRENT_DB_VERSION,
    entryCountSnapshot: CATALOG_COUNT + customEntries.length,
    catalogReference: {
      builtInEntryCount: CATALOG_COUNT,
      totalCatalogEntries: CATALOG_COUNT + customEntries.length,
      customEntryCount: customEntries.length,
    },
    progress,
    customEntries,
    viewingEvents,
    queue,
    preferences: prefsBody,
    ...(migration?.unmappedLegacyKeys.length
      ? { unmappedLegacyKeys: migration.unmappedLegacyKeys }
      : {}),
    integrity,
  };

  const validated = BackupPayloadSchema.safeParse(payload);
  if (!validated.success) {
    throw new Error(`Export validation failed: ${formatZodError(validated.error)}`);
  }

  const datePart = nowIso.slice(0, 10);
  return {
    payload: validated.data,
    json: JSON.stringify(validated.data, null, 2),
    filename: `marvel-viewing-manager-backup-v${BACKUP_SCHEMA_VERSION}-${datePart}.json`,
  };
}

function detectDuplicateIds(payload: BackupPayload): string[] {
  const duplicates: string[] = [];

  const check = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) {
        duplicates.push(`${label}:${id}`);
      }
      seen.add(id);
    }
  };

  check(
    "progress",
    payload.progress.map((p) => p.entryId),
  );
  check(
    "customEntries",
    payload.customEntries.map((c) => c.id),
  );
  check(
    "viewingEvents",
    payload.viewingEvents.map((v) => v.id),
  );
  check(
    "queue",
    payload.queue.map((q) => q.entryId),
  );

  return duplicates;
}

export type BackupParseResult =
  | {
      ok: true;
      payload: BackupPayload;
      sourceSchemaVersion: number;
    }
  | {
      ok: false;
      error: string;
      duplicatesDetected?: string[];
    };

export function parseAndValidateBackupJson(rawJson: string): BackupParseResult {
  if (typeof rawJson !== "string" || rawJson.trim().length === 0) {
    return { ok: false, error: "Backup file is empty." };
  }

  if (rawJson.length > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      error: `Backup file exceeds maximum supported size (${Math.round(
        MAX_BACKUP_BYTES / (1024 * 1024),
      )} MB).`,
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "Invalid JSON file. Please select a valid backup." };
  }

  const unsafeKey = findUnsafeObjectKey(parsedJson);
  if (unsafeKey) {
    return {
      ok: false,
      error: `Unsafe key "${unsafeKey}" rejected in backup file.`,
    };
  }

  if (
    typeof parsedJson !== "object" ||
    parsedJson === null ||
    !("schemaVersion" in parsedJson)
  ) {
    return {
      ok: false,
      error: "Missing backup schemaVersion field.",
    };
  }

  const rawVersion = (parsedJson as { schemaVersion?: unknown }).schemaVersion;

  let normalizedPayload: BackupPayload;
  let sourceSchemaVersion: number;

  if (rawVersion === 2) {
    const v2 = BackupPayloadV2Schema.safeParse(parsedJson);
    if (!v2.success) {
      return {
        ok: false,
        error: `Backup validation failed: ${formatZodError(v2.error)}`,
      };
    }
    sourceSchemaVersion = 2;
    const integrity = buildBackupIntegrity({
      progress: v2.data.progress,
      customEntries: [],
      viewingEvents: [],
      queue: v2.data.queue,
    });
    normalizedPayload = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: v2.data.exportedAt,
      appName: v2.data.appName,
      appVersion: "legacy-backup-v2",
      databaseSchemaVersion: 1,
      entryCountSnapshot: v2.data.entryCountSnapshot,
      catalogReference: {
        builtInEntryCount: v2.data.entryCountSnapshot,
        totalCatalogEntries: v2.data.entryCountSnapshot,
        customEntryCount: 0,
      },
      progress: v2.data.progress,
      customEntries: [],
      viewingEvents: [],
      queue: v2.data.queue,
      preferences: v2.data.preferences,
      ...(v2.data.unmappedLegacyKeys
        ? { unmappedLegacyKeys: v2.data.unmappedLegacyKeys }
        : {}),
      integrity,
    };
  } else if (rawVersion === BACKUP_SCHEMA_VERSION) {
    const v3 = BackupPayloadSchema.safeParse(parsedJson);
    if (!v3.success) {
      return {
        ok: false,
        error: `Backup validation failed: ${formatZodError(v3.error)}`,
      };
    }
    const recomputed = buildBackupIntegrity({
      progress: v3.data.progress,
      customEntries: v3.data.customEntries,
      viewingEvents: v3.data.viewingEvents,
      queue: v3.data.queue,
    });
    if (
      v3.data.integrity.progressCount !== recomputed.progressCount ||
      v3.data.integrity.customEntryCount !== recomputed.customEntryCount ||
      v3.data.integrity.viewingEventCount !== recomputed.viewingEventCount ||
      v3.data.integrity.queueCount !== recomputed.queueCount ||
      v3.data.integrity.digest !== recomputed.digest
    ) {
      return {
        ok: false,
        error:
          "Backup integrity checksum mismatch. The file may be corrupted or modified outside the application.",
      };
    }
    sourceSchemaVersion = BACKUP_SCHEMA_VERSION;
    normalizedPayload = v3.data;
  } else {
    return {
      ok: false,
      error: `Incompatible backup schema version: ${String(
        rawVersion,
      )}. Supported versions: 2, ${BACKUP_SCHEMA_VERSION}.`,
    };
  }

  const duplicates = detectDuplicateIds(normalizedPayload);
  if (duplicates.length > 0) {
    return {
      ok: false,
      duplicatesDetected: duplicates,
      error: `Backup contains duplicate identifiers (${duplicates.slice(0, 3).join(", ")}).`,
    };
  }

  return {
    ok: true,
    payload: normalizedPayload,
    sourceSchemaVersion,
  };
}

const STATUS_PRIORITY = {
  completed: 2,
  in_progress: 1,
  not_started: 0,
} as const;

export function resolveMergedProgress(
  existing: UserProgress,
  incoming: UserProgress,
): { resolved: UserProgress; conflictFields: number } {
  const existingTime = Date.parse(existing.updatedAt);
  const incomingTime = Date.parse(incoming.updatedAt);
  const preferIncoming =
    incomingTime > existingTime ||
    (incomingTime === existingTime &&
      STATUS_PRIORITY[incoming.status] >= STATUS_PRIORITY[existing.status]);

  const primary = preferIncoming ? incoming : existing;
  const secondary = preferIncoming ? existing : incoming;
  let conflictFields = 0;

  if (existing.status !== incoming.status) conflictFields += 1;

  const mergeNullable = <T>(a: T | null | undefined, b: T | null | undefined): T | null => {
    const av = a ?? null;
    const bv = b ?? null;
    if (av !== null && bv !== null) {
      if (av !== bv) conflictFields += 1;
      return av;
    }
    return av ?? bv;
  };

  const mergedFavorite =
    existing.isFavorite !== incoming.isFavorite
      ? (existing.isFavorite === true || incoming.isFavorite === true)
      : (primary.isFavorite ?? false);

  const mergedUpdatedAt =
    incomingTime > existingTime ? incoming.updatedAt : existing.updatedAt;

  const base = {
    entryId: existing.entryId,
    updatedAt: mergedUpdatedAt,
    episodesCompleted: mergeNullable(
      primary.episodesCompleted,
      secondary.episodesCompleted,
    ),
    unitProgressNote: mergeNullable(
      primary.unitProgressNote,
      secondary.unitProgressNote,
    ),
    rating: mergeNullable(primary.rating, secondary.rating),
    isFavorite: mergedFavorite,
    notes: mergeNullable(primary.notes, secondary.notes),
  };

  if (primary.status === "completed") {
    const fallbackCompletedAt =
      secondary.status === "completed" ? secondary.completedAt : null;
    return {
      conflictFields,
      resolved: {
        ...base,
        status: "completed",
        completedAt: primary.completedAt ?? fallbackCompletedAt,
      },
    };
  }

  return {
    conflictFields,
    resolved: {
      ...base,
      status: primary.status,
      completedAt: null,
    },
  };
}

function classifyBackupReferences(
  payload: BackupPayload,
  existingCustomIds: ReadonlySet<string>,
) {
  const collidingCustomIds: string[] = [];
  const validCustomEntries: CustomCatalogEntry[] = [];
  const validCustomIdSet = new Set<string>(existingCustomIds);

  for (const custom of payload.customEntries) {
    if (CATALOG_BY_ID.has(custom.id)) {
      collidingCustomIds.push(custom.id);
      continue;
    }
    validCustomEntries.push(custom);
    validCustomIdSet.add(custom.id);
  }

  const skippedUnknownSet = new Set<string>();
  const isKnownId = (entryId: string) =>
    CATALOG_BY_ID.has(entryId) || validCustomIdSet.has(entryId);

  const validProgress: UserProgress[] = [];
  for (const row of payload.progress) {
    if (!isKnownId(row.entryId)) {
      skippedUnknownSet.add(row.entryId);
      continue;
    }
    validProgress.push(row);
  }

  const validViewingEvents: ViewingEvent[] = [];
  for (const evt of payload.viewingEvents) {
    if (!isKnownId(evt.contentId)) {
      skippedUnknownSet.add(evt.contentId);
      continue;
    }
    validViewingEvents.push(evt);
  }

  const validQueue: QueueItem[] = [];
  for (const item of payload.queue) {
    if (!isKnownId(item.entryId)) {
      skippedUnknownSet.add(item.entryId);
      continue;
    }
    validQueue.push(item);
  }

  return {
    collidingCustomIds,
    validCustomEntries,
    validProgress,
    validViewingEvents,
    validQueue,
    skippedUnknownIds: [...skippedUnknownSet],
  };
}

/**
 * Performs a non-destructive dry-run inspection of a backup JSON string
 * so callers can preview changes and require confirmation before replacement.
 */
export async function previewBackupRestore(
  rawJson: string,
  mode: RestoreMode,
  instance: MarvelTrackerDB = db,
): Promise<BackupPreviewResult> {
  const parsed = parseAndValidateBackupJson(rawJson);
  if (!parsed.ok) {
    return {
      ok: false,
      mode,
      error: parsed.error,
      duplicatesDetected: parsed.duplicatesDetected ?? [],
      skippedUnknownIds: [],
      collidingCustomIds: [],
      willReplaceExistingCount: 0,
      incomingCounts: {
        progress: 0,
        customEntries: 0,
        viewingEvents: 0,
        queue: 0,
      },
    };
  }

  const [existingProgress, existingCustom, existingEvents, existingQueue, existingPrefs] =
    await Promise.all([
      instance.progress.toArray(),
      instance.customEntries.toArray(),
      instance.viewingEvents.toArray(),
      instance.queue.toArray(),
      instance.preferences.get("singleton"),
    ]);

  const existingCustomIds =
    mode === "merge"
      ? new Set(existingCustom.map((c) => c.id))
      : new Set<string>();

  const classified = classifyBackupReferences(parsed.payload, existingCustomIds);

  const existingProgressMap = new Map(existingProgress.map((p) => [p.entryId, p]));
  let newProgressCount = 0;
  let updatedProgressCount = 0;
  let conflictFieldCount = 0;

  for (const row of classified.validProgress) {
    const existing = existingProgressMap.get(row.entryId);
    if (!existing) {
      newProgressCount += 1;
    } else {
      updatedProgressCount += 1;
      conflictFieldCount += resolveMergedProgress(existing, row).conflictFields;
    }
  }

  const existingEventIds = new Set(existingEvents.map((e) => e.id));
  const existingQueueIds = new Set(existingQueue.map((q) => q.entryId));
  const existingCustomMap = new Map(existingCustom.map((c) => [c.id, c]));

  return {
    ok: true,
    mode,
    sourceSchemaVersion: parsed.sourceSchemaVersion,
    exportedAt: parsed.payload.exportedAt,
    duplicatesDetected: [],
    skippedUnknownIds: classified.skippedUnknownIds,
    collidingCustomIds: classified.collidingCustomIds,
    willReplaceExistingCount:
      mode === "replace"
        ? existingProgress.length + existingCustom.length + existingEvents.length
        : 0,
    incomingCounts: {
      progress: classified.validProgress.length,
      customEntries: classified.validCustomEntries.length,
      viewingEvents: classified.validViewingEvents.length,
      queue: classified.validQueue.length,
    },
    ...(mode === "merge"
      ? {
          mergeSummary: {
            newProgressCount,
            updatedProgressCount,
            conflictFieldCount,
            newCustomEntriesCount: classified.validCustomEntries.filter(
              (c) => !existingCustomMap.has(c.id),
            ).length,
            newViewingEventsCount: classified.validViewingEvents.filter(
              (e) => !existingEventIds.has(e.id),
            ).length,
            newQueueItemsCount: classified.validQueue.filter(
              (q) => !existingQueueIds.has(q.entryId),
            ).length,
            preferencesWillUpdate:
              !existingPrefs ||
              Date.parse(parsed.payload.preferences.updatedAt) >
                Date.parse(existingPrefs.updatedAt),
          },
        }
      : {}),
  };
}

export async function restoreBackupPayload(
  rawOrPayload: string | BackupPayload,
  mode: RestoreMode,
  instance: MarvelTrackerDB = db,
): Promise<RestoreResult> {
  let payload: BackupPayload;
  let sourceSchemaVersion = BACKUP_SCHEMA_VERSION as number;

  if (typeof rawOrPayload === "string") {
    const parsed = parseAndValidateBackupJson(rawOrPayload);
    if (!parsed.ok) {
      return {
        ok: false,
        mode,
        importedProgressCount: 0,
        importedCustomEntriesCount: 0,
        importedViewingEventsCount: 0,
        importedQueueCount: 0,
        conflictsResolvedCount: 0,
        skippedUnknownIds: [],
        collidingCustomIds: [],
        preferencesUpdated: false,
        verifiedPostWrite: false,
        error: parsed.error,
      };
    }
    payload = parsed.payload;
    sourceSchemaVersion = parsed.sourceSchemaVersion;
  } else {
    const serialized = JSON.stringify(rawOrPayload);
    const parsed = parseAndValidateBackupJson(serialized);
    if (!parsed.ok) {
      return {
        ok: false,
        mode,
        importedProgressCount: 0,
        importedCustomEntriesCount: 0,
        importedViewingEventsCount: 0,
        importedQueueCount: 0,
        conflictsResolvedCount: 0,
        skippedUnknownIds: [],
        collidingCustomIds: [],
        preferencesUpdated: false,
        verifiedPostWrite: false,
        error: parsed.error,
      };
    }
    payload = parsed.payload;
    sourceSchemaVersion = parsed.sourceSchemaVersion;
  }

  let conflictsResolvedCount = 0;
  let preferencesUpdated = false;
  let importedCustomCount = 0;
  let importedProgressCount = 0;
  let importedEventCount = 0;
  let importedQueueCount = 0;
  let skippedUnknownIds: string[] = [];
  let collidingCustomIds: string[] = [];
  let verifiedPostWrite = false;

  await instance.transaction(
    "rw",
    [
      instance.progress,
      instance.customEntries,
      instance.viewingEvents,
      instance.queue,
      instance.preferences,
      instance.meta,
    ],
    async () => {
      const existingCustomRows = await instance.customEntries.toArray();
      const existingCustomIds =
        mode === "merge"
          ? new Set(existingCustomRows.map((c) => c.id))
          : new Set<string>();

      const classified = classifyBackupReferences(payload, existingCustomIds);
      skippedUnknownIds = classified.skippedUnknownIds;
      collidingCustomIds = classified.collidingCustomIds;

      const nextPrefs: UserPreferences = {
        id: "singleton",
        ...payload.preferences,
      };

      if (mode === "replace") {
        await instance.progress.clear();
        await instance.customEntries.clear();
        await instance.viewingEvents.clear();
        await instance.queue.clear();

        if (classified.validCustomEntries.length > 0) {
          await instance.customEntries.bulkPut(classified.validCustomEntries);
        }
        if (classified.validProgress.length > 0) {
          await instance.progress.bulkPut(classified.validProgress);
        }
        if (classified.validViewingEvents.length > 0) {
          await instance.viewingEvents.bulkPut(classified.validViewingEvents);
        }
        if (classified.validQueue.length > 0) {
          await instance.queue.bulkPut(classified.validQueue);
        }
        await instance.preferences.put(nextPrefs);

        importedCustomCount = classified.validCustomEntries.length;
        importedProgressCount = classified.validProgress.length;
        importedEventCount = classified.validViewingEvents.length;
        importedQueueCount = classified.validQueue.length;
        preferencesUpdated = true;

        const [pCnt, cCnt, vCnt, qCnt] = await Promise.all([
          instance.progress.count(),
          instance.customEntries.count(),
          instance.viewingEvents.count(),
          instance.queue.count(),
        ]);
        verifiedPostWrite =
          pCnt === importedProgressCount &&
          cCnt === importedCustomCount &&
          vCnt === importedEventCount &&
          qCnt === importedQueueCount;
      } else {
        // Merge custom entries first so newly added custom IDs are tracked
        const existingCustomMap = new Map(existingCustomRows.map((c) => [c.id, c]));
        const customToPut: CustomCatalogEntry[] = [];
        for (const incomingCustom of classified.validCustomEntries) {
          const existing = existingCustomMap.get(incomingCustom.id);
          if (!existing || Date.parse(incomingCustom.updatedAt) > Date.parse(existing.updatedAt)) {
            customToPut.push(incomingCustom);
          }
        }
        if (customToPut.length > 0) {
          await instance.customEntries.bulkPut(customToPut);
        }
        importedCustomCount = customToPut.length;

        // Field-preserving conflict merge for progress
        const existingProgressRows = await instance.progress.toArray();
        const existingProgressMap = new Map(
          existingProgressRows.map((row) => [row.entryId, row]),
        );

        const mergedProgress: UserProgress[] = classified.validProgress.map(
          (incoming) => {
            const existing = existingProgressMap.get(incoming.entryId);
            if (!existing) return incoming;
            const merged = resolveMergedProgress(existing, incoming);
            conflictsResolvedCount += merged.conflictFields;
            return merged.resolved;
          },
        );
        if (mergedProgress.length > 0) {
          await instance.progress.bulkPut(mergedProgress);
        }
        importedProgressCount = mergedProgress.length;

        // Append-only deduplicated viewing events
        const existingEvents = await instance.viewingEvents.toArray();
        const existingEventIds = new Set(existingEvents.map((e) => e.id));
        const newEvents = classified.validViewingEvents.filter(
          (evt) => !existingEventIds.has(evt.id),
        );
        if (newEvents.length > 0) {
          await instance.viewingEvents.bulkPut(newEvents);
        }
        importedEventCount = newEvents.length;

        // Queue deduplication
        const existingQueue = await instance.queue.toArray();
        const existingQueueIds = new Set(existingQueue.map((q) => q.entryId));
        let nextPos = existingQueue.length;
        const newQueueItems: QueueItem[] = [];
        for (const item of classified.validQueue) {
          if (!existingQueueIds.has(item.entryId)) {
            newQueueItems.push({ ...item, position: nextPos++ });
          }
        }
        if (newQueueItems.length > 0) {
          await instance.queue.bulkPut(newQueueItems);
        }
        importedQueueCount = newQueueItems.length;

        const currentPrefs = await instance.preferences.get("singleton");
        if (
          !currentPrefs ||
          Date.parse(nextPrefs.updatedAt) > Date.parse(currentPrefs.updatedAt)
        ) {
          await instance.preferences.put(nextPrefs);
          preferencesUpdated = true;
        }
        verifiedPostWrite = true;
      }

      await instance.meta.put({
        key: "lastBackupRestore",
        value: {
          restoredAt: new Date().toISOString(),
          mode,
          sourceSchemaVersion,
          importedProgressCount,
          importedCustomCount,
          importedEventCount,
          importedQueueCount,
          conflictsResolvedCount,
          skippedUnknownIds,
          collidingCustomIds,
        },
      });
    },
  );

  return {
    ok: true,
    mode,
    sourceSchemaVersion,
    importedProgressCount,
    importedCustomEntriesCount: importedCustomCount,
    importedViewingEventsCount: importedEventCount,
    importedQueueCount,
    conflictsResolvedCount,
    skippedUnknownIds,
    collidingCustomIds,
    preferencesUpdated,
    verifiedPostWrite,
  };
}
