import {
  CATALOG_BY_EXACT_TITLE,
  CATALOG_BY_NORMALIZED_TITLE,
} from "@/data/catalog";
import {
  LegacyWatchedItemsSchema,
  UserProgressSchema,
  findUnsafeObjectKey,
} from "@/data/schemas";
import { normalizeLookupText } from "@/domain/normalize";
import type { MigrationReport, UserProgress } from "@/types/progress";
import type { ThemePreference } from "@/types/theme";
import { db, type MarvelTrackerDB } from "./database";
import { createDefaultPreferences } from "./repositories";

export const LEGACY_WATCHED_KEY = "watchedItems";
export const LEGACY_WATCHED_BACKUP_KEY = "watchedItems_legacy_backup";
export const LEGACY_THEME_KEY = "color-theme";
export const LEGACY_ANALYTICS_KEY = "analytics-collapsed";
export const MIGRATION_META_KEY = "legacyMigrationV1";

export interface MigrationDependencies {
  db?: MarvelTrackerDB;
  storage?: Pick<Storage, "getItem" | "setItem">;
  now?: () => string;
}

function getSafeStorage(
  custom?: Pick<Storage, "getItem" | "setItem">,
): Pick<Storage, "getItem" | "setItem"> | null {
  if (custom) return custom;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function resolveCatalogEntryForTitle(rawTitle: string) {
  const exact = CATALOG_BY_EXACT_TITLE.get(rawTitle);
  if (exact) return exact;
  return CATALOG_BY_NORMALIZED_TITLE.get(normalizeLookupText(rawTitle));
}

function readLegacyTheme(
  storage: Pick<Storage, "getItem" | "setItem"> | null,
): ThemePreference | null {
  if (!storage) return null;
  try {
    const val = storage.getItem(LEGACY_THEME_KEY);
    if (val === "light" || val === "dark") {
      return val;
    }
  } catch {
    // Ignore storage read restriction.
  }
  return null;
}

function hasLegacyAnalyticsPreference(
  storage: Pick<Storage, "getItem" | "setItem"> | null,
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(LEGACY_ANALYTICS_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Non-destructive, idempotent migration from legacy Phase 0 localStorage
 * (`watchedItems`, `color-theme`) into Dexie IndexedDB.
 *
 * - Never deletes `watchedItems` or `color-theme` from localStorage.
 * - Preserves a raw `watchedItems_legacy_backup` snapshot before writing.
 * - Never fabricates historical watch timestamps (`completedAt: null`).
 * - Never overwrites pre-existing IndexedDB progress records.
 * - Records unmapped/malformed entries cleanly in `MigrationReport`.
 */
export async function runLegacyMigration(
  deps: MigrationDependencies = {},
): Promise<MigrationReport> {
  const instance = deps.db ?? db;
  const storage = getSafeStorage(deps.storage);
  const nowIso = deps.now ? deps.now() : new Date().toISOString();

  const existingMeta = await instance.meta.get(MIGRATION_META_KEY);
  const existingReport = existingMeta?.value as MigrationReport | undefined;
  if (existingReport?.completed) {
    return existingReport;
  }

  const themeMigrated = readLegacyTheme(storage);
  const analyticsCollapsedDetected = hasLegacyAnalyticsPreference(storage);
  let rawWatched: string | null = null;
  try {
    rawWatched = storage ? storage.getItem(LEGACY_WATCHED_KEY) : null;
  } catch {
    rawWatched = null;
  }

  // No legacy watched data present — record skipped migration (still migrate theme if present).
  if (!rawWatched && !themeMigrated) {
    const skippedReport: MigrationReport = {
      completed: true,
      status: "skipped",
      migratedAt: nowIso,
      totalLegacyKeys: 0,
      migratedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      duplicateCount: 0,
      unmappedLegacyKeys: [],
      themeMigrated: null,
      ...(analyticsCollapsedDetected ? { analyticsCollapsedDetected: true } : {}),
    };
    await instance.meta.put({ key: MIGRATION_META_KEY, value: skippedReport });
    return skippedReport;
  }

  // Preserve a raw backup snapshot before parsing or writing to IndexedDB.
  if (rawWatched && storage) {
    try {
      if (!storage.getItem(LEGACY_WATCHED_BACKUP_KEY)) {
        storage.setItem(LEGACY_WATCHED_BACKUP_KEY, rawWatched);
      }
    } catch {
      // Non-fatal if localStorage quota prevents copying backup.
    }
  }

  let parsedEntries: Record<string, unknown> = {};
  if (rawWatched) {
    let jsonValue: unknown;
    try {
      jsonValue = JSON.parse(rawWatched);
    } catch {
      const failedReport: MigrationReport = {
        completed: false,
        status: "failed",
        migratedAt: nowIso,
        totalLegacyKeys: 0,
        migratedCount: 0,
        skippedCount: 0,
        failedCount: 1,
        duplicateCount: 0,
        unmappedLegacyKeys: [],
        themeMigrated,
        error: "Malformed JSON in legacy localStorage.watchedItems",
      };
      await instance.meta.put({ key: MIGRATION_META_KEY, value: failedReport });
      return failedReport;
    }

    const unsafeKey = findUnsafeObjectKey(jsonValue);
    if (unsafeKey) {
      const failedReport: MigrationReport = {
        completed: false,
        status: "failed",
        migratedAt: nowIso,
        totalLegacyKeys: 0,
        migratedCount: 0,
        skippedCount: 0,
        failedCount: 1,
        duplicateCount: 0,
        unmappedLegacyKeys: [],
        themeMigrated,
        error: `Unsafe key "${unsafeKey}" rejected in legacy localStorage.watchedItems`,
      };
      await instance.meta.put({ key: MIGRATION_META_KEY, value: failedReport });
      return failedReport;
    }

    const validatedObj = LegacyWatchedItemsSchema.safeParse(jsonValue);
    if (!validatedObj.success) {
      const failedReport: MigrationReport = {
        completed: false,
        status: "failed",
        migratedAt: nowIso,
        totalLegacyKeys: 0,
        migratedCount: 0,
        skippedCount: 0,
        failedCount: 1,
        duplicateCount: 0,
        unmappedLegacyKeys: [],
        themeMigrated,
        error: "Unexpected structure in legacy localStorage.watchedItems",
      };
      await instance.meta.put({ key: MIGRATION_META_KEY, value: failedReport });
      return failedReport;
    }
    parsedEntries = validatedObj.data;
  }

  const keys = Object.keys(parsedEntries);
  const toPersist: UserProgress[] = [];
  const seenMappedIds = new Set<string>();
  const unmappedLegacyKeys: string[] = [];

  let skippedCount = 0;
  let failedCount = 0;
  let duplicateCount = 0;

  for (const rawTitle of keys) {
    const rawVal = parsedEntries[rawTitle];
    if (rawVal === false || rawVal === null || rawVal === undefined) {
      skippedCount++;
      continue;
    }
    if (rawVal !== true) {
      failedCount++;
      unmappedLegacyKeys.push(rawTitle);
      continue;
    }

    const match = resolveCatalogEntryForTitle(rawTitle);
    if (!match) {
      failedCount++;
      unmappedLegacyKeys.push(rawTitle);
      continue;
    }

    if (seenMappedIds.has(match.id)) {
      duplicateCount++;
      continue;
    }

    const existingRow = await instance.progress.get(match.id);
    if (existingRow) {
      duplicateCount++;
      seenMappedIds.add(match.id);
      continue;
    }

    const record: UserProgress = {
      entryId: match.id,
      status: "completed",
      completedAt: null,
      updatedAt: nowIso,
      isFavorite: false,
      rating: null,
      notes: null,
      episodesCompleted: null,
      unitProgressNote: null,
    };

    const validatedRecord = UserProgressSchema.safeParse(record);
    if (!validatedRecord.success) {
      failedCount++;
      unmappedLegacyKeys.push(rawTitle);
      continue;
    }

    seenMappedIds.add(match.id);
    toPersist.push(validatedRecord.data);
  }

  const status: MigrationReport["status"] =
    failedCount > 0 ? "partial" : "completed";

  const report: MigrationReport = {
    completed: true,
    status,
    migratedAt: nowIso,
    totalLegacyKeys: keys.length,
    migratedCount: toPersist.length,
    skippedCount,
    failedCount,
    duplicateCount,
    unmappedLegacyKeys,
    themeMigrated,
    ...(analyticsCollapsedDetected ? { analyticsCollapsedDetected: true } : {}),
  };

  await instance.transaction(
    "rw",
    [instance.progress, instance.preferences, instance.meta],
    async () => {
      if (toPersist.length > 0) {
        await instance.progress.bulkPut(toPersist);
      }

      const existingPrefs = await instance.preferences.get("singleton");
      if (!existingPrefs) {
        await instance.preferences.put(
          createDefaultPreferences(themeMigrated ?? "system", nowIso),
        );
      } else if (themeMigrated && existingPrefs.theme === "system") {
        await instance.preferences.put({
          ...existingPrefs,
          theme: themeMigrated,
          updatedAt: nowIso,
        });
      }

      await instance.meta.put({ key: MIGRATION_META_KEY, value: report });
    },
  );

  return report;
}
