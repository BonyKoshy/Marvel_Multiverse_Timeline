import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MarvelTrackerDB,
  addToQueue,
  createCustomEntry,
  createDatabaseInstance,
  exportBackupPayload,
  getAllProgress,
  getCustomEntries,
  getEntryProgress,
  getQueue,
  getUserPreferences,
  getViewingEvents,
  parseAndValidateBackupJson,
  previewBackupRestore,
  recordRewatch,
  restoreBackupPayload,
  setViewingStatus,
  toggleFavorite,
  updateEntryNotes,
  updatePersonalRating,
  updateUserPreferences,
} from "@/db";

let dbA: MarvelTrackerDB;
let dbB: MarvelTrackerDB;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  dbA = createDatabaseInstance(`test-backup-a-${counter}`);
  dbB = createDatabaseInstance(`test-backup-b-${counter}`);
  await dbA.open();
  await dbB.open();
});

afterEach(async () => {
  await dbA.delete();
  await dbB.delete();
});

describe("Backup Export & Restore Infrastructure (v3 + Legacy v2 Compatibility)", () => {
  it("exports schema-versioned v3 JSON with integrity digest, custom entries, and viewing events", async () => {
    await setViewingStatus("film-iron-man", "completed", dbA);
    await recordRewatch("film-iron-man", "2026-12-21T10:00:00.000Z", dbA);
    await toggleFavorite("film-iron-man", true, dbA);
    await updatePersonalRating("film-iron-man", 5, dbA);
    await updateEntryNotes("film-iron-man", "Started it all", dbA);
    await addToQueue("film-avengers-doomsday", dbA);
    await updateUserPreferences({ theme: "dark" }, dbA);
    await createCustomEntry(
      {
        id: "custom-fan-short",
        title: "Custom Test Featurette",
        type: "Special",
        eraId: "multiverse-saga",
        eraLabel: "Multiverse Saga",
        universe: "Earth-616",
        yearLabel: "2025",
        startYear: 2025,
      },
      dbA,
    );

    const exported = await exportBackupPayload(dbA, "2026-12-20T14:00:00.000Z");
    expect(exported.filename).toBe("marvel-viewing-manager-backup-v3-2026-12-20.json");
    expect(exported.payload.schemaVersion).toBe(3);
    expect(exported.payload.databaseSchemaVersion).toBe(2);
    expect(exported.payload.catalogReference.builtInEntryCount).toBe(179);
    expect(exported.payload.catalogReference.customEntryCount).toBe(1);
    expect(exported.payload.entryCountSnapshot).toBe(180);
    expect(exported.payload.progress).toHaveLength(1);
    expect(exported.payload.customEntries).toHaveLength(1);
    expect(exported.payload.viewingEvents).toHaveLength(2);
    expect(exported.payload.queue).toHaveLength(1);
    expect(exported.payload.integrity.digest.startsWith("fnv1a-")).toBe(true);

    const parsed = parseAndValidateBackupJson(exported.json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.sourceSchemaVersion).toBe(3);
    }
  });

  it("rejects malformed JSON, incompatible versions, tampered digests, duplicate IDs, and unsafe keys", () => {
    expect(parseAndValidateBackupJson("{broken").ok).toBe(false);
    expect(parseAndValidateBackupJson("").ok).toBe(false);

    const wrongVersion = parseAndValidateBackupJson(
      JSON.stringify({ schemaVersion: 99, progress: [] }),
    );
    expect(wrongVersion.ok).toBe(false);
    if (!wrongVersion.ok) {
      expect(wrongVersion.error).toContain("Incompatible backup schema version");
    }

    const unsafeKey = parseAndValidateBackupJson(
      '{"schemaVersion":3,"__proto__":{"polluted":true}}',
    );
    expect(unsafeKey.ok).toBe(false);
    if (!unsafeKey.ok) {
      expect(unsafeKey.error).toContain("Unsafe key");
    }
  });

  it("detects corrupted checksum digests and duplicate IDs inside backups", async () => {
    await setViewingStatus("film-iron-man", "completed", dbA);
    const { payload } = await exportBackupPayload(dbA);

    const tampered = {
      ...payload,
      integrity: { ...payload.integrity, digest: "fnv1a-0000000000000000" },
    };
    const tamperedParse = parseAndValidateBackupJson(JSON.stringify(tampered));
    expect(tamperedParse.ok).toBe(false);
    if (!tamperedParse.ok) {
      expect(tamperedParse.error).toContain("integrity checksum mismatch");
    }

    // Also test duplicate progress ID detection on v2 legacy import
    const legacyDupJson = JSON.stringify({
      schemaVersion: 2,
      exportedAt: "2026-12-20T12:00:00.000Z",
      appName: "marvel-multiverse-tracker",
      entryCountSnapshot: 179,
      progress: [
        payload.progress[0]!,
        payload.progress[0]!,
      ],
      queue: [],
      preferences: payload.preferences,
    });
    const dupRes = parseAndValidateBackupJson(legacyDupJson);
    expect(dupRes.ok).toBe(false);
    if (!dupRes.ok) {
      expect(dupRes.duplicatesDetected).toEqual(["progress:film-iron-man"]);
    }
  });

  it("previews merge/replace changes and preserves non-null annotations across field-level conflict merges", async () => {
    await setViewingStatus("film-iron-man", "completed", dbA);
    await toggleFavorite("film-iron-man", true, dbA);
    await updatePersonalRating("film-iron-man", 5, dbA);
    await addToQueue("film-thor", dbA);
    const { json, payload } = await exportBackupPayload(dbA);

    // Pre-populate dbB with a newer note on Iron Man (without rating) + another film
    await setViewingStatus("film-iron-man", "completed", dbB);
    await updateEntryNotes("film-iron-man", "Keep my local notes", dbB);
    await setViewingStatus("film-captain-america-the-first-avenger", "completed", dbB);

    const preview = await previewBackupRestore(json, "merge", dbB);
    expect(preview.ok).toBe(true);
    expect(preview.mergeSummary?.updatedProgressCount).toBe(1);

    const mergeResult = await restoreBackupPayload(payload, "merge", dbB);
    expect(mergeResult.ok).toBe(true);
    expect(mergeResult.verifiedPostWrite).toBe(true);
    expect(await getAllProgress(dbB)).toHaveLength(2);

    // Merged Iron Man retains BOTH rating=5/favorite from dbA AND notes from dbB
    const ironManMerged = await getEntryProgress("film-iron-man", dbB);
    expect(ironManMerged?.rating).toBe(5);
    expect(ironManMerged?.isFavorite).toBe(true);
    expect(ironManMerged?.notes).toBe("Keep my local notes");
    expect((await getViewingEvents(dbB)).length).toBeGreaterThanOrEqual(1);

    // Replace mode cleanly resets dbB to dbA's exact snapshot
    const replacePreview = await previewBackupRestore(json, "replace", dbB);
    expect(replacePreview.ok).toBe(true);
    expect(replacePreview.willReplaceExistingCount).toBeGreaterThan(0);

    const replaceResult = await restoreBackupPayload(payload, "replace", dbB);
    expect(replaceResult.ok).toBe(true);
    expect(replaceResult.verifiedPostWrite).toBe(true);
    expect(await getAllProgress(dbB)).toHaveLength(1);
    expect(await getEntryProgress("film-captain-america-the-first-avenger", dbB)).toBeUndefined();
    expect((await getQueue(dbB)).map((q) => q.entryId)).toEqual(["film-thor"]);
    expect((await getUserPreferences(dbB)).theme).toBe("system");
    expect(await getCustomEntries(dbB)).toHaveLength(0);
  });

  it("imports backwards-compatible v2 backups and safely skips unknown entry IDs", async () => {
    const v2Json = JSON.stringify({
      schemaVersion: 2,
      exportedAt: "2026-12-20T12:00:00.000Z",
      appName: "marvel-multiverse-tracker",
      entryCountSnapshot: 179,
      progress: [
        {
          entryId: "film-iron-man",
          status: "completed",
          completedAt: null,
          updatedAt: "2026-12-20T12:00:00.000Z",
        },
        {
          entryId: "removed-future-id",
          status: "completed",
          completedAt: null,
          updatedAt: "2026-12-20T12:00:00.000Z",
        },
      ],
      queue: [],
      preferences: {
        theme: "dark",
        defaultViewMode: "list",
        showRankLabels: false,
        celebrationEffects: false,
        showSpeculativeEntries: false,
        updatedAt: "2026-12-20T12:00:00.000Z",
      },
    });

    const res = await restoreBackupPayload(v2Json, "replace", dbB);
    expect(res.ok).toBe(true);
    expect(res.sourceSchemaVersion).toBe(2);
    expect(res.skippedUnknownIds).toEqual(["removed-future-id"]);
    expect((await getEntryProgress("film-iron-man", dbB))?.status).toBe("completed");
    expect((await getUserPreferences(dbB)).theme).toBe("dark");
  });
});
