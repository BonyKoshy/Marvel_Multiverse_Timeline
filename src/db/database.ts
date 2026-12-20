import Dexie, { type Table } from "dexie";
import type { CustomCatalogEntry } from "@/types/catalog";
import type {
  MetaRecord,
  QueueItem,
  UserPreferences,
  UserProgress,
  ViewingEvent,
} from "@/types/progress";

export const DEFAULT_DB_NAME = "marvel-multiverse-tracker";
export const CURRENT_DB_VERSION = 2;

export class MarvelTrackerDB extends Dexie {
  progress!: Table<UserProgress, string>;
  customEntries!: Table<CustomCatalogEntry, string>;
  viewingEvents!: Table<ViewingEvent, string>;
  queue!: Table<QueueItem, string>;
  preferences!: Table<UserPreferences, string>;
  meta!: Table<MetaRecord, string>;

  constructor(name: string = DEFAULT_DB_NAME) {
    super(name);

    // Phase 3 baseline schema
    this.version(1).stores({
      progress: "entryId, status, completedAt, updatedAt, isFavorite",
      queue: "entryId, position",
      preferences: "id",
      meta: "key",
    });

    // Phase 7 schema: adds customEntries, append-only viewingEvents, and backfills v1 progress defaults
    this.version(CURRENT_DB_VERSION)
      .stores({
        progress: "entryId, status, completedAt, updatedAt, isFavorite",
        customEntries: "id, title, type, eraId, universe, chronologyOrder, createdAt, updatedAt",
        viewingEvents: "id, contentId, eventType, occurredAt, createdAt, source",
        queue: "entryId, position",
        preferences: "id",
        meta: "key",
      })
      .upgrade(async (tx) => {
        const nowIso = new Date().toISOString();
        let upgradedProgressCount = 0;

        await tx
          .table("progress")
          .toCollection()
          .modify((row: Partial<UserProgress>) => {
            if (row.isFavorite === undefined) row.isFavorite = false;
            if (row.rating === undefined) row.rating = null;
            if (row.notes === undefined) row.notes = null;
            if (row.episodesCompleted === undefined) row.episodesCompleted = null;
            if (row.unitProgressNote === undefined) row.unitProgressNote = null;
            upgradedProgressCount += 1;
          });

        await tx.table("meta").put({
          key: "schemaUpgradeV2",
          value: {
            fromVersion: 1,
            toVersion: CURRENT_DB_VERSION,
            upgradedAt: nowIso,
            upgradedProgressCount,
          },
        });
      });
  }
}

export const db = new MarvelTrackerDB();

export function createDatabaseInstance(name: string): MarvelTrackerDB {
  return new MarvelTrackerDB(name);
}

export async function verifyDatabaseAvailable(
  instance: MarvelTrackerDB = db,
): Promise<boolean> {
  try {
    await instance.open();
    return instance.isOpen();
  } catch {
    return false;
  }
}
