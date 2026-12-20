import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  LEGACY_ANALYTICS_KEY,
  LEGACY_THEME_KEY,
  LEGACY_WATCHED_BACKUP_KEY,
  LEGACY_WATCHED_KEY,
  MarvelTrackerDB,
  createDatabaseInstance,
  getAllProgress,
  getEntryProgress,
  getMigrationReport,
  getUserPreferences,
  getViewingEvents,
  runLegacyMigration,
  setViewingStatus,
  toggleFavorite,
  updateEntryNotes,
} from "@/db";

class MemoryStorage implements Pick<Storage, "getItem" | "setItem"> {
  private map = new Map<string, string>();
  constructor(initial: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(initial)) {
      this.map.set(k, v);
    }
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

let testDb: MarvelTrackerDB;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  testDb = createDatabaseInstance(`test-migration-db-${counter}`);
  await testDb.open();
});

afterEach(async () => {
  await testDb.delete();
});

describe("Legacy localStorage Migration", () => {
  it("migrates watched entries and theme non-destructively while creating raw backup", async () => {
    const legacyWatched = JSON.stringify({
      "Iron Man": true,
      "Avengers: Doomsday": true,
      "A Funny Thing Happened on the Way to Thor's Hammer": true, // straight apostrophe matches curly ’
    });
    const storage = new MemoryStorage({
      [LEGACY_WATCHED_KEY]: legacyWatched,
      [LEGACY_THEME_KEY]: "light",
    });

    const report = await runLegacyMigration({
      db: testDb,
      storage,
      now: () => "2026-12-20T12:00:00.000Z",
    });

    expect(report.completed).toBe(true);
    expect(report.status).toBe("completed");
    expect(report.totalLegacyKeys).toBe(3);
    expect(report.migratedCount).toBe(3);
    expect(report.failedCount).toBe(0);
    expect(report.unmappedLegacyKeys).toEqual([]);
    expect(report.themeMigrated).toBe("light");

    // Verify original localStorage untouched and raw backup preserved
    expect(storage.getItem(LEGACY_WATCHED_KEY)).toBe(legacyWatched);
    expect(storage.getItem(LEGACY_WATCHED_BACKUP_KEY)).toBe(legacyWatched);

    const ironMan = await getEntryProgress("film-iron-man", testDb);
    const doomsday = await getEntryProgress("film-avengers-doomsday", testDb);
    const hammer = await getEntryProgress(
      "short-a-funny-thing-happened-on-the-way-to-thors-hammer",
      testDb,
    );
    expect(ironMan?.status).toBe("completed");
    expect(ironMan?.completedAt).toBeNull();
    expect(doomsday?.status).toBe("completed");
    expect(hammer?.status).toBe("completed");
    // Legacy migration must NOT fabricate historical ViewingEvent timestamps
    expect(await getViewingEvents(testDb)).toHaveLength(0);

    const prefs = await getUserPreferences(testDb);
    expect(prefs.theme).toBe("light");
  });

  it("is idempotent on repeated execution and preserves existing user progress", async () => {
    // Pre-existing user record with favorite & note before migration runs
    await setViewingStatus("film-iron-man", "completed", testDb);
    await toggleFavorite("film-iron-man", true, testDb);
    await updateEntryNotes("film-iron-man", "Rewatch favorite", testDb);

    const storage = new MemoryStorage({
      [LEGACY_WATCHED_KEY]: JSON.stringify({
        "Iron Man": true,
        "The Avengers": true,
      }),
    });

    const first = await runLegacyMigration({ db: testDb, storage });
    expect(first.migratedCount).toBe(1); // The Avengers migrated; Iron Man counted as duplicate
    expect(first.duplicateCount).toBe(1);

    const ironMan = await getEntryProgress("film-iron-man", testDb);
    expect(ironMan?.isFavorite).toBe(true);
    expect(ironMan?.notes).toBe("Rewatch favorite");

    // Second run should immediately return cached report without duplicating
    const second = await runLegacyMigration({ db: testDb, storage });
    expect(second).toEqual(first);
    expect(await getAllProgress(testDb)).toHaveLength(2);
  });

  it("handles missing legacy keys cleanly", async () => {
    const storage = new MemoryStorage();
    const report = await runLegacyMigration({ db: testDb, storage });

    expect(report.completed).toBe(true);
    expect(report.status).toBe("skipped");
    expect(report.migratedCount).toBe(0);
    expect(await getAllProgress(testDb)).toHaveLength(0);
  });

  it("handles malformed legacy JSON safely without discarding raw data", async () => {
    const storage = new MemoryStorage({
      [LEGACY_WATCHED_KEY]: "{not valid json",
    });

    const report = await runLegacyMigration({ db: testDb, storage });
    expect(report.completed).toBe(false);
    expect(report.status).toBe("failed");
    expect(report.error).toContain("Malformed JSON");
    expect(storage.getItem(LEGACY_WATCHED_KEY)).toBe("{not valid json");
    expect(storage.getItem(LEGACY_WATCHED_BACKUP_KEY)).toBe("{not valid json");
  });

  it("handles partial failures, false values, and duplicate aliases without losing progress", async () => {
    const storage = new MemoryStorage({
      [LEGACY_WATCHED_KEY]: JSON.stringify({
        "Iron Man": true,
        "Thor": false,
        "Unknown Deleted Movie": true,
        "A Funny Thing Happened on the Way to Thor's Hammer": true,
        "A Funny Thing Happened on the Way to Thor’s Hammer": true,
      }),
    });

    const report = await runLegacyMigration({ db: testDb, storage });
    expect(report.completed).toBe(true);
    expect(report.status).toBe("partial");
    expect(report.totalLegacyKeys).toBe(5);
    expect(report.migratedCount).toBe(2);
    expect(report.skippedCount).toBe(1);
    expect(report.failedCount).toBe(1);
    expect(report.duplicateCount).toBe(1);
    expect(report.unmappedLegacyKeys).toEqual(["Unknown Deleted Movie"]);

    const storedReport = await getMigrationReport(testDb);
    expect(storedReport?.unmappedLegacyKeys).toEqual(["Unknown Deleted Movie"]);
  });

  it("rejects prototype-pollution keys and records analytics-collapsed presence without mutating legacy keys", async () => {
    const poisoned = '{"__proto__":{"admin":true},"Iron Man":true}';
    const storage = new MemoryStorage({
      [LEGACY_WATCHED_KEY]: poisoned,
      [LEGACY_ANALYTICS_KEY]: "false",
    });

    const report = await runLegacyMigration({ db: testDb, storage });
    expect(report.completed).toBe(false);
    expect(report.status).toBe("failed");
    expect(report.error).toContain("Unsafe key");
    expect(storage.getItem(LEGACY_WATCHED_KEY)).toBe(poisoned);
    expect(storage.getItem(LEGACY_ANALYTICS_KEY)).toBe("false");
  });
});
