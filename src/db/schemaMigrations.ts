import { CATALOG_BY_ID, CATALOG_BY_NORMALIZED_TITLE } from "@/data/catalog";
import {
  CustomCatalogEntrySchema,
  UserPreferencesSchema,
  UserProgressSchema,
  ViewingEventSchema,
  formatZodError,
} from "@/data/schemas";
import { normalizeLookupText } from "@/domain/normalize";
import type {
  OrphanedProgressRecord,
  SchemaMigrationRecord,
  UserProgress,
} from "@/types/progress";
import { CURRENT_DB_VERSION, db, type MarvelTrackerDB } from "./database";

export const SCHEMA_HISTORY_KEY = "schemaHistoryV2";
export const ORPHANED_RECORDS_META_KEY = "orphanedRecordsReport";

export interface IntegrityVerificationResult {
  valid: boolean;
  record: SchemaMigrationRecord;
  orphans: OrphanedProgressRecord[];
  validationErrors: string[];
}

/**
 * Inspects persisted IndexedDB tables against Zod schemas and catalog/custom references,
 * detecting orphaned references non-destructively and recording the verified schema state in `meta`.
 */
export async function verifyAndRecordDatabaseIntegrity(
  instance: MarvelTrackerDB = db,
  nowIso: string = new Date().toISOString(),
): Promise<IntegrityVerificationResult> {
  const [progressRows, customRows, eventRows, queueRows, prefsRows] =
    await Promise.all([
      instance.progress.toArray(),
      instance.customEntries.toArray(),
      instance.viewingEvents.toArray(),
      instance.queue.toArray(),
      instance.preferences.toArray(),
    ]);

  const validationErrors: string[] = [];
  const customIds = new Set<string>();

  for (const custom of customRows) {
    if (CATALOG_BY_ID.has(custom.id)) {
      validationErrors.push(`Custom entry "${custom.id}" collides with built-in catalog ID`);
    }
    const parsed = CustomCatalogEntrySchema.safeParse(custom);
    if (!parsed.success) {
      validationErrors.push(
        `Custom entry "${custom.id}": ${formatZodError(parsed.error)}`,
      );
    }
    customIds.add(custom.id);
  }

  const orphans: OrphanedProgressRecord[] = [];
  const orphanedIdSet = new Set<string>();

  const checkOrphan = (
    entryId: string,
    sourceTable: "progress" | "queue",
  ) => {
    if (CATALOG_BY_ID.has(entryId) || customIds.has(entryId)) return;
    orphanedIdSet.add(entryId);
    const suggestion = CATALOG_BY_NORMALIZED_TITLE.get(
      normalizeLookupText(entryId.replace(/^[a-z-]+?-/, "").replace(/-/g, " ")),
    );
    orphans.push({
      entryId,
      sourceTable,
      ...(suggestion
        ? { suggestedEntryId: suggestion.id, suggestedTitle: suggestion.title }
        : {}),
    });
  };

  for (const row of progressRows) {
    const parsed = UserProgressSchema.safeParse(row);
    if (!parsed.success) {
      validationErrors.push(
        `Progress "${row.entryId}": ${formatZodError(parsed.error)}`,
      );
    }
    checkOrphan(row.entryId, "progress");
  }

  for (const item of queueRows) {
    checkOrphan(item.entryId, "queue");
  }

  for (const evt of eventRows) {
    const parsed = ViewingEventSchema.safeParse(evt);
    if (!parsed.success) {
      validationErrors.push(`ViewingEvent "${evt.id}": ${formatZodError(parsed.error)}`);
    }
  }

  for (const prefs of prefsRows) {
    const parsed = UserPreferencesSchema.safeParse(prefs);
    if (!parsed.success) {
      validationErrors.push(`Preferences: ${formatZodError(parsed.error)}`);
    }
  }

  const prevUpgradeMeta = await instance.meta.get("schemaUpgradeV2");
  const fromVersion =
    prevUpgradeMeta &&
    typeof prevUpgradeMeta.value === "object" &&
    prevUpgradeMeta.value !== null &&
    "fromVersion" in prevUpgradeMeta.value
      ? Number((prevUpgradeMeta.value as { fromVersion: number }).fromVersion)
      : CURRENT_DB_VERSION;

  const status: SchemaMigrationRecord["status"] =
    validationErrors.length > 0
      ? "failed"
      : fromVersion < CURRENT_DB_VERSION
        ? "upgraded"
        : "verified";

  const record: SchemaMigrationRecord = {
    fromVersion,
    toVersion: CURRENT_DB_VERSION,
    migratedAt: nowIso,
    status,
    verifiedRecordCounts: {
      progress: progressRows.length,
      customEntries: customRows.length,
      viewingEvents: eventRows.length,
      queue: queueRows.length,
      preferences: prefsRows.length,
    },
    orphanedEntryIds: [...orphanedIdSet],
    ...(validationErrors.length > 0
      ? { error: validationErrors[0] }
      : {}),
  };

  await instance.transaction("rw", instance.meta, async () => {
    await instance.meta.put({ key: SCHEMA_HISTORY_KEY, value: record });
    await instance.meta.put({ key: ORPHANED_RECORDS_META_KEY, value: orphans });
  });

  return {
    valid: validationErrors.length === 0,
    record,
    orphans,
    validationErrors,
  };
}

/**
 * Reconciles an orphaned progress record onto a valid target entry ID inside a single transaction,
 * preserving annotations/status when target does not yet exist without discarding data prematurely.
 */
export async function reconcileOrphanedProgressRecord(
  orphanedEntryId: string,
  targetEntryId: string,
  instance: MarvelTrackerDB = db,
): Promise<boolean> {
  const customMatch = await instance.customEntries.get(targetEntryId);
  if (!CATALOG_BY_ID.has(targetEntryId) && !customMatch) {
    return false;
  }

  return instance.transaction(
    "rw",
    [instance.progress, instance.queue, instance.meta],
    async () => {
      const oldRow = await instance.progress.get(orphanedEntryId);
      if (!oldRow) return false;

      const existingTarget = await instance.progress.get(targetEntryId);
      if (!existingTarget) {
        const migrated: UserProgress = {
          ...oldRow,
          entryId: targetEntryId,
          updatedAt: new Date().toISOString(),
        };
        await instance.progress.put(migrated);
      }

      await instance.progress.delete(orphanedEntryId);

      const oldQueue = await instance.queue.get(orphanedEntryId);
      if (oldQueue) {
        const targetQueue = await instance.queue.get(targetEntryId);
        if (!targetQueue) {
          await instance.queue.put({ ...oldQueue, entryId: targetEntryId });
        }
        await instance.queue.delete(orphanedEntryId);
      }

      return true;
    },
  );
}
