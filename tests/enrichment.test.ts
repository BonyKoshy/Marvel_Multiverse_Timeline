import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CATALOG, CATALOG_BY_ID } from "@/data/catalog";
import {
  MarvelTrackerDB,
  createDatabaseInstance,
  getEntryProgress,
  setViewingStatus,
  toggleFavorite,
  updateEntryNotes,
  updatePersonalRating,
} from "@/db";
import {
  matchAndEnrichCatalog,
  validateSuppliedRecord,
} from "@/domain/enrichment";
import { sortCatalogEntries } from "@/domain/selectors";
import type { UserProgress } from "@/types/progress";

let testDb: MarvelTrackerDB;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  testDb = createDatabaseInstance(`test-enrich-db-${counter}`);
  await testDb.open();
});

afterEach(async () => {
  await testDb.delete();
});

describe("Phase 4.5 Metadata Validation, Matching & Integration", () => {
  it("validates exact, partial month, partial year, and unknown date records while rejecting invalid ones", () => {
    const validExact = validateSuppliedRecord({
      catalogId: "mvm-037-iron-man",
      title: "Iron Man",
      contentType: "Film",
      releaseDate: "2008-05-02",
      releaseDateType: "exact",
      releaseYear: 2008,
      releaseRegion: "US",
      releaseType: "theatrical",
      releaseDateSource: "Marvel Studios",
      verificationStatus: "verified",
    });
    expect(validExact.ok).toBe(true);

    const validMonth = validateSuppliedRecord({
      catalogId: "mvm-003-captain-america-first-vengeance",
      title: "Captain America: First Vengeance",
      contentType: "Comic",
      releaseDate: "2011-02",
      releaseDateType: "month",
      releaseYear: 2011,
      releaseRegion: "US",
      releaseType: "digital_comic",
      releaseDateSource: "Marvel Comics",
      verificationStatus: "estimated",
    });
    expect(validMonth.ok).toBe(true);

    const validYear = validateSuppliedRecord({
      catalogId: "mvm-175-visionquest",
      title: "VisionQuest",
      contentType: "TV Series",
      releaseDate: "2026",
      releaseDateType: "year",
      releaseYear: 2026,
      releaseRegion: "US",
      releaseType: "streaming",
      releaseDateSource: "Disney+",
      verificationStatus: "announced",
    });
    expect(validYear.ok).toBe(true);

    const validUnknown = validateSuppliedRecord({
      catalogId: "test-unknown",
      title: "Untitled",
      contentType: "Film",
      releaseDate: null,
      releaseDateType: "unknown",
      releaseYear: null,
      releaseRegion: null,
      releaseType: null,
      releaseDateSource: null,
      verificationStatus: "unknown",
    });
    expect(validUnknown.ok).toBe(true);

    const badCalendar = validateSuppliedRecord({
      catalogId: "bad-cal",
      title: "Bad Date",
      contentType: "Film",
      releaseDate: "2023-02-29",
      releaseDateType: "exact",
      releaseYear: 2023,
      releaseRegion: "US",
      releaseType: "theatrical",
      releaseDateSource: "Test",
      verificationStatus: "verified",
    });
    expect(badCalendar.ok).toBe(false);

    const badStatus = validateSuppliedRecord({
      catalogId: "bad-status",
      title: "Bad Status",
      contentType: "Film",
      releaseDate: "2023-02-17",
      releaseDateType: "exact",
      releaseYear: 2023,
      releaseRegion: "US",
      releaseType: "theatrical",
      releaseDateSource: "Test",
      verificationStatus: "confirmed_rumor",
    });
    expect(badStatus.ok).toBe(false);
  });

  it("matches by ID, externalCatalogId, and normalized title fallback, and detects duplicates/unmatched/conflicts", () => {
    const sample = CATALOG.slice(0, 3);
    const report = matchAndEnrichCatalog(sample, [
      // Match by internal ID
      {
        catalogId: sample[0]!.id,
        title: sample[0]!.title,
        contentType: sample[0]!.type,
        releaseDate: "2025-08-01",
        releaseDateType: "exact",
        releaseYear: 2025,
        releaseRegion: "US",
        releaseType: "streaming",
        releaseDateSource: "Disney+",
        verificationStatus: "verified",
      },
      // Match by externalCatalogId
      {
        catalogId: sample[1]!.externalCatalogId!,
        title: sample[1]!.title,
        contentType: sample[1]!.type,
        releaseDate: "2022-01-12",
        releaseDateType: "exact",
        releaseYear: 2022,
        releaseRegion: "US",
        releaseType: "digital_comic",
        releaseDateSource: "Marvel Comics",
        verificationStatus: "verified",
      },
      // Duplicate of #1
      {
        catalogId: sample[0]!.id,
        title: sample[0]!.title,
        contentType: sample[0]!.type,
        releaseDate: "2025-08-01",
        releaseDateType: "exact",
        releaseYear: 2025,
        releaseRegion: "US",
        releaseType: "streaming",
        releaseDateSource: "Disney+",
        verificationStatus: "verified",
      },
      // Fallback normalized title match with conflict detection
      {
        catalogId: "custom-fallback-id",
        title: "  captain america: first vengeance ",
        contentType: "Comic",
        chronologicalTimeframe: "1940",
        releaseDate: "2011-02",
        releaseDateType: "month",
        releaseYear: 2011,
        releaseRegion: "US",
        releaseType: "digital_comic",
        releaseDateSource: "Marvel Comics",
        verificationStatus: "estimated",
      },
      // Unmatched record
      {
        catalogId: "unknown-999",
        title: "Nonexistent Film",
        contentType: "Film",
        releaseDate: "2020-01-01",
        releaseDateType: "exact",
        releaseYear: 2020,
        releaseRegion: "US",
        releaseType: "theatrical",
        releaseDateSource: "Test",
        verificationStatus: "verified",
      },
    ]);

    expect(report.matchedCount).toBe(3);
    expect(report.duplicateIds).toEqual([sample[0]!.id]);
    expect(report.unmatchedRecords).toHaveLength(1);
    expect(report.conflicts).toHaveLength(1);
    expect(report.conflicts[0]?.field).toBe("yearLabel");
  });

  it("keeps release order strictly separate from chronological order across all 179 entries", () => {
    const emptyMap = new Map<string, UserProgress>();
    const byChronology = sortCatalogEntries(CATALOG, emptyMap, "chronology-asc");
    const byRelease = sortCatalogEntries(CATALOG, emptyMap, "release-asc");

    // Chronological order starts with Eyes of Wakanda (1260 BC), places Logan directly between Kraven the Hunter and Deadpool & Wolverine, and ends with Avengers: Secret Wars
    expect(byChronology[0]?.id).toBe("animated-series-eyes-of-wakanda");
    expect(byChronology[149]?.id).toBe("film-kraven-the-hunter");
    expect(byChronology[150]?.id).toBe("film-logan");
    expect(byChronology[151]?.id).toBe("film-deadpool-and-wolverine");
    expect(byChronology[178]?.id).toBe("film-avengers-secret-wars");

    // Release order starts with X-Men: The Animated Series (1992-10-31);
    // month-dated Daredevil S3 (2027-03) precedes the latest release Avengers: Secret Wars (2027-12-17)
    expect(byRelease[0]?.id).toBe("animated-series-x-men-the-animated-series");
    expect(byRelease[0]?.releaseDate).toBe("1992-10-31");
    expect(byRelease[byRelease.length - 2]?.id).toBe("tv-series-daredevil-born-again-season-3");
    expect(byRelease[byRelease.length - 2]?.releaseDate).toBe("2027-03");
    expect(byRelease[byRelease.length - 1]?.id).toBe("film-avengers-secret-wars");
    expect(byRelease[byRelease.length - 1]?.releaseDate).toBe("2027-12-17");

    // Chronological metadata on Logan remains intact despite 2017 theatrical release
    const logan = CATALOG_BY_ID.get("film-logan");
    expect(logan?.startYear).toBe(2029);
    expect(logan?.releaseDate).toBe("2017-03-03");
    expect(logan?.chronologyOrder).toBe(1505);
  });

  it("preserves user progress, ratings, favorites, and notes alongside enriched catalog IDs", async () => {
    await setViewingStatus("film-avengers-doomsday", "completed", testDb);
    await toggleFavorite("film-avengers-doomsday", true, testDb);
    await updatePersonalRating("film-avengers-doomsday", 5, testDb);
    await updateEntryNotes("film-avengers-doomsday", "Preserved across metadata enrichment", testDb);

    const progress = await getEntryProgress("film-avengers-doomsday", testDb);
    const catalogItem = CATALOG_BY_ID.get("film-avengers-doomsday");

    expect(catalogItem?.releaseDate).toBe("2026-12-18");
    expect(progress?.status).toBe("completed");
    expect(progress?.isFavorite).toBe(true);
    expect(progress?.rating).toBe(5);
    expect(progress?.notes).toBe("Preserved across metadata enrichment");
  });
});
