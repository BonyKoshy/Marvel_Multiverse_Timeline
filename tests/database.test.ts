import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  CURRENT_DB_VERSION,
  DataValidationError,
  MarvelTrackerDB,
  addToQueue,
  bulkSetViewingStatus,
  createCustomEntry,
  createDatabaseInstance,
  deleteCustomEntry,
  getAllProgress,
  getCompletedProgress,
  getCustomEntries,
  getEntryProgress,
  getEntryViewingEvents,
  getFavoriteProgress,
  getQueue,
  getSchemaMigrationRecord,
  getUserPreferences,
  getViewingEvents,
  reconcileOrphanedProgressRecord,
  recordRewatch,
  removeFromQueue,
  resetAllViewingData,
  setViewingStatus,
  toggleFavorite,
  updateCustomEntry,
  updateEntryNotes,
  updateEpisodeProgress,
  updatePersonalRating,
  updateUserPreferences,
  verifyAndRecordDatabaseIntegrity,
} from "@/db";

let testDb: MarvelTrackerDB;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  testDb = createDatabaseInstance(`test-marvel-db-${counter}`);
  await testDb.open();
});

afterEach(async () => {
  await testDb.delete();
});

describe("Dexie Persistence, Schema v2, Viewing Events & Custom Entries", () => {
  it("initializes cleanly at schema version 2 and performs CRUD for progress, ratings, favorites, and notes", async () => {
    expect(CURRENT_DB_VERSION).toBe(2);
    expect(testDb.verno).toBe(2);

    const id = "tv-series-wandavision";

    const inProg = await updateEpisodeProgress(
      id,
      { episodesCompleted: 4, unitProgressNote: "Stopped after Episode 4" },
      testDb,
    );
    expect(inProg.status).toBe("in_progress");
    expect(inProg.completedAt).toBeNull();
    expect(inProg.episodesCompleted).toBe(4);

    const rated = await updatePersonalRating(id, 4.5, testDb);
    expect(rated.rating).toBe(4.5);
    expect(rated.status).toBe("in_progress");

    const faved = await toggleFavorite(id, true, testDb);
    expect(faved.isFavorite).toBe(true);

    const noted = await updateEntryNotes(id, "Great sitcom homages.", testDb);
    expect(noted.notes).toBe("Great sitcom homages.");

    const completed = await setViewingStatus(id, "completed", testDb);
    expect(completed.status).toBe("completed");
    expect(completed.completedAt).not.toBeNull();
    expect(completed.rating).toBe(4.5);
    expect(completed.isFavorite).toBe(true);
    expect(completed.notes).toBe("Great sitcom homages.");

    const fetched = await getEntryProgress(id, testDb);
    expect(fetched?.status).toBe("completed");
  });

  it("logs append-only ViewingEvents on watch, unwatch, and rewatch without erasing prior history", async () => {
    const id = "film-iron-man";

    await setViewingStatus(id, "completed", testDb);
    await setViewingStatus(id, "not_started", testDb);
    await recordRewatch(id, "2026-12-22T18:30:00.000Z", testDb);

    const events = await getEntryViewingEvents(id, testDb);
    expect(events).toHaveLength(3);
    expect(events.map((e) => e.eventType)).toContain("watched");
    expect(events.map((e) => e.eventType)).toContain("unwatched");
    expect(events.map((e) => e.eventType)).toContain("rewatched");

    const current = await getEntryProgress(id, testDb);
    expect(current?.status).toBe("completed");
    expect(current?.completedAt).toBe("2026-12-22T18:30:00.000Z");
    expect((await getViewingEvents(testDb)).length).toBe(3);
  });

  it("supports custom entry CRUD, collision protection, and watching custom entries", async () => {
    await expect(
      createCustomEntry(
        {
          id: "film-iron-man",
          title: "Colliding Entry",
          type: "Film",
          eraId: "mcu-phase-one",
          eraLabel: "MCU Phase One",
          universe: "Earth-616",
          yearLabel: "2008",
          startYear: 2008,
        },
        testDb,
      ),
    ).rejects.toThrow(DataValidationError);

    const created = await createCustomEntry(
      {
        id: "custom-one-shot-special",
        title: "Custom Fan Special",
        type: "Special",
        eraId: "multiverse-saga",
        eraLabel: "Multiverse Saga",
        universe: "Alternate Universe",
        yearLabel: "2025",
        startYear: 2025,
      },
      testDb,
    );
    expect(created.isCustom).toBe(true);
    expect(await getCustomEntries(testDb)).toHaveLength(1);

    await setViewingStatus(created.id, "completed", testDb);
    await addToQueue(created.id, testDb);

    const updated = await updateCustomEntry(
      created.id,
      { title: "Custom Fan Special (Director Cut)" },
      testDb,
    );
    expect(updated.title).toBe("Custom Fan Special (Director Cut)");
    expect((await getEntryProgress(created.id, testDb))?.status).toBe("completed");

    await deleteCustomEntry(created.id, {}, testDb);
    expect(await getCustomEntries(testDb)).toHaveLength(0);
    expect(await getEntryProgress(created.id, testDb)).toBeUndefined();
    expect(await getQueue(testDb)).toHaveLength(0);
  });

  it("supports indexed status queries, favorite filtering, and ordered queue operations", async () => {
    await setViewingStatus("film-iron-man", "completed", testDb);
    await setViewingStatus("film-avengers-doomsday", "completed", testDb);
    await setViewingStatus("tv-series-loki-s1-s2", "in_progress", testDb);
    await toggleFavorite("film-iron-man", true, testDb);

    const completed = await getCompletedProgress(testDb);
    expect(completed.map((c) => c.entryId).sort()).toEqual([
      "film-avengers-doomsday",
      "film-iron-man",
    ]);

    const favs = await getFavoriteProgress(testDb);
    expect(favs.map((f) => f.entryId)).toEqual(["film-iron-man"]);

    await addToQueue("tv-series-loki-s1-s2", testDb);
    await addToQueue("film-avengers-endgame", testDb);
    let queue = await getQueue(testDb);
    expect(queue.map((q) => q.entryId)).toEqual([
      "tv-series-loki-s1-s2",
      "film-avengers-endgame",
    ]);

    await removeFromQueue("tv-series-loki-s1-s2", testDb);
    queue = await getQueue(testDb);
    expect(queue.map((q) => q.entryId)).toEqual(["film-avengers-endgame"]);
  });

  it("rejects invalid ratings or unknown entry IDs before writing", async () => {
    await expect(
      updatePersonalRating("film-iron-man", 10, testDb),
    ).rejects.toThrow(DataValidationError);

    await expect(
      setViewingStatus("non-existent-entry", "completed", testDb),
    ).rejects.toThrow(DataValidationError);

    const rows = await getAllProgress(testDb);
    expect(rows).toHaveLength(0);
  });

  it("performs atomic bulk updates and safe full progress reset", async () => {
    const count = await bulkSetViewingStatus(
      ["film-iron-man", "film-thor", "film-captain-america-the-first-avenger"],
      "completed",
      testDb,
    );
    expect(count).toBe(3);
    expect(await getViewingEvents(testDb)).toHaveLength(3);

    await addToQueue("film-the-avengers", testDb);
    await resetAllViewingData(testDb);

    expect(await getAllProgress(testDb)).toHaveLength(0);
    expect(await getQueue(testDb)).toHaveLength(0);
    // Genuine viewing history remains intact unless explicitly purged
    expect(await getViewingEvents(testDb)).toHaveLength(3);
  });

  it("persists and updates UserPreferences cleanly", async () => {
    const initial = await getUserPreferences(testDb);
    expect(initial.theme).toBe("system");

    const updated = await updateUserPreferences(
      { theme: "dark", showRankLabels: true },
      testDb,
    );
    expect(updated.theme).toBe("dark");
    expect(updated.showRankLabels).toBe(true);
  });

  it("upgrades real v1 databases to v2 preserving rows, recording schema history, and surfacing orphans safely", async () => {
    const upgradeDbName = `test-upgrade-db-${counter}`;
    await testDb.close();

    // Seed an explicit Phase 3 v1 db including a valid row and an orphaned row
    const v1 = new Dexie(upgradeDbName);
    v1.version(1).stores({
      progress: "entryId, status, completedAt, updatedAt, isFavorite",
      queue: "entryId, position",
      preferences: "id",
      meta: "key",
    });
    await v1.open();
    await v1.table("progress").put({
      entryId: "film-iron-man",
      status: "completed",
      completedAt: null,
      updatedAt: "2026-12-20T00:00:00.000Z",
    });
    await v1.table("progress").put({
      entryId: "film-old-orphaned-key",
      status: "completed",
      completedAt: null,
      updatedAt: "2026-12-20T00:00:00.000Z",
    });
    v1.close();

    // Reopen using production MarvelTrackerDB (v2 upgrade runs automatically)
    const upgradedDb = createDatabaseInstance(upgradeDbName);
    await upgradedDb.open();

    const ironMan = await getEntryProgress("film-iron-man", upgradedDb);
    expect(ironMan?.status).toBe("completed");
    expect(ironMan?.isFavorite).toBe(false);

    // Orphans are preserved (never silently deleted) and reported by integrity audit
    const integrity = await verifyAndRecordDatabaseIntegrity(upgradedDb);
    expect(integrity.valid).toBe(true);
    expect(integrity.record.fromVersion).toBe(1);
    expect(integrity.record.toVersion).toBe(2);
    expect(integrity.record.status).toBe("upgraded");
    expect(integrity.orphans.map((o) => o.entryId)).toEqual(["film-old-orphaned-key"]);
    expect((await getSchemaMigrationRecord(upgradedDb))?.toVersion).toBe(2);

    // Reconciling moves the orphan cleanly to a valid catalog ID
    const reconciled = await reconcileOrphanedProgressRecord(
      "film-old-orphaned-key",
      "film-thor",
      upgradedDb,
    );
    expect(reconciled).toBe(true);
    expect(await getEntryProgress("film-thor", upgradedDb)).toBeDefined();
    expect(await getEntryProgress("film-old-orphaned-key", upgradedDb)).toBeUndefined();

    await upgradedDb.delete();
  });
});
