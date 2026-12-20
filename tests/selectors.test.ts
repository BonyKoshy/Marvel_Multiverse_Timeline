import { describe, expect, it } from "vitest";
import { CATALOG } from "@/data/catalog";
import {
  DEFAULT_CATALOG_FILTERS,
  calculateDashboardStats,
  countActiveFilters,
  filterCatalogEntries,
  getChronologicalPositionMap,
  getUnclassifiedChronologyEntries,
  groupEntriesByEra,
  groupEntriesByReleaseYear,
  sortCatalogEntries,
} from "@/domain/selectors";
import type { CatalogEntry } from "@/types/catalog";
import type { UserProgress } from "@/types/progress";

function makeProgressMap(rows: UserProgress[]): Map<string, UserProgress> {
  return new Map(rows.map((r) => [r.entryId, r]));
}

describe("Domain Selectors — Search, Filter, Sort, Grouping & Dashboard", () => {
  it("calculates accurate dashboard totals, completion percentage, continue watching, and recently watched order", () => {
    const progressMap = makeProgressMap([
      {
        entryId: "film-iron-man",
        status: "completed",
        completedAt: "2026-12-10T10:00:00.000Z",
        updatedAt: "2026-12-10T10:00:00.000Z",
        isFavorite: true,
        rating: 5,
      },
      {
        entryId: "film-avengers-doomsday",
        status: "completed",
        completedAt: "2026-12-18T12:00:00.000Z",
        updatedAt: "2026-12-18T12:00:00.000Z",
      },
      {
        entryId: "film-thor",
        status: "completed",
        completedAt: null,
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
      {
        entryId: "tv-series-wandavision",
        status: "in_progress",
        completedAt: null,
        updatedAt: "2026-12-19T08:00:00.000Z",
        unitProgressNote: "Episode 4",
      },
      {
        entryId: "tv-series-loki-s1-s2",
        status: "in_progress",
        completedAt: null,
        updatedAt: "2026-12-20T09:00:00.000Z",
      },
    ]);

    const stats = calculateDashboardStats(CATALOG, progressMap, [
      { entryId: "film-the-avengers", addedAt: "2026-12-19T00:00:00.000Z", position: 0 },
    ]);

    expect(stats.totalCount).toBe(179);
    expect(stats.completedCount).toBe(3);
    expect(stats.inProgressCount).toBe(2);
    expect(stats.unwatchedCount).toBe(174);
    expect(stats.favoriteCount).toBe(1);
    expect(stats.completionPercentage).toBe(Math.round((3 / 179) * 100));
    expect(stats.undatedCompletedCount).toBe(1);
    expect(stats.continueWatching.map((c) => c.entry.id)).toEqual([
      "tv-series-loki-s1-s2",
      "tv-series-wandavision",
    ]);
    expect(stats.recentlyWatched.map((r) => r.entry.id)).toEqual([
      "film-avengers-doomsday",
      "film-iron-man",
    ]);
    expect(stats.pinnedQueue.map((q) => q.id)).toEqual(["film-the-avengers"]);
    expect(stats.upNext).toHaveLength(5);
  });

  it("supports exact, partial, case-insensitive, apostrophe-normalized, empty, and no-result search", () => {
    const emptyMap = makeProgressMap([]);

    expect(
      filterCatalogEntries(CATALOG, emptyMap, {
        ...DEFAULT_CATALOG_FILTERS,
        search: "",
      }),
    ).toHaveLength(179);

    const exact = filterCatalogEntries(CATALOG, emptyMap, {
      ...DEFAULT_CATALOG_FILTERS,
      search: "Avengers: Doomsday",
    });
    expect(exact).toHaveLength(1);
    expect(exact[0]?.id).toBe("film-avengers-doomsday");

    const partialCaseInsensitive = filterCatalogEntries(CATALOG, emptyMap, {
      ...DEFAULT_CATALOG_FILTERS,
      search: "spider-man",
    });
    expect(partialCaseInsensitive.length).toBeGreaterThanOrEqual(10);

    // Straight apostrophe query finds entry stored with curly ’
    const apostrophe = filterCatalogEntries(CATALOG, emptyMap, {
      ...DEFAULT_CATALOG_FILTERS,
      search: "Thor's Hammer",
    });
    expect(apostrophe).toHaveLength(1);

    const none = filterCatalogEntries(CATALOG, emptyMap, {
      ...DEFAULT_CATALOG_FILTERS,
      search: "nonexistent-marvel-entry-xyz",
    });
    expect(none).toHaveLength(0);
  });

  it("combines filters accurately, tracks active counts, and hides speculative entries unless enabled", () => {
    const progressMap = makeProgressMap([
      {
        entryId: "film-x-men",
        status: "completed",
        completedAt: null,
        updatedAt: "2026-12-20T00:00:00.000Z",
        isFavorite: true,
      },
    ]);

    const filters = {
      ...DEFAULT_CATALOG_FILTERS,
      universe: "Earth-10005",
      selectedTypes: ["Film"] as const,
    };
    const combined = filterCatalogEntries(CATALOG, progressMap, filters);
    expect(combined).toHaveLength(7);
    expect(countActiveFilters(filters)).toBe(2);

    const favOnly = filterCatalogEntries(CATALOG, progressMap, {
      ...filters,
      favoritesOnly: true,
      status: "completed",
    });
    expect(favOnly.map((e) => e.id)).toEqual(["film-x-men"]);

    const speculativeEntry: CatalogEntry = {
      ...CATALOG[0]!,
      id: "film-rumored-test",
      chronologyOrder: 99999,
      releaseStatus: "speculative",
    };
    const withSpec = [...CATALOG, speculativeEntry];
    expect(
      filterCatalogEntries(withSpec, progressMap, DEFAULT_CATALOG_FILTERS, {
        showSpeculativeEntries: false,
      }),
    ).toHaveLength(179);
    expect(
      filterCatalogEntries(withSpec, progressMap, DEFAULT_CATALOG_FILTERS, {
        showSpeculativeEntries: true,
      }),
    ).toHaveLength(180);
  });

  it("distinguishes chronological, release, alphabetical, watched-date, and status sorting", () => {
    const datedEntries: CatalogEntry[] = [
      { ...CATALOG[0]!, id: "a", title: "Zebra", chronologyOrder: 10, releaseDate: "2020-05-01", releaseYear: 2020 },
      { ...CATALOG[1]!, id: "b", title: "Alpha", chronologyOrder: 20, releaseDate: "2010-05-01", releaseYear: 2010 },
      { ...CATALOG[2]!, id: "c", title: "Middle", chronologyOrder: 30, releaseDate: null, releaseYear: null },
    ];
    const progressMap = makeProgressMap([
      {
        entryId: "b",
        status: "completed",
        completedAt: "2026-12-10T00:00:00.000Z",
        updatedAt: "2026-12-10T00:00:00.000Z",
      },
      {
        entryId: "c",
        status: "completed",
        completedAt: "2026-12-15T00:00:00.000Z",
        updatedAt: "2026-12-15T00:00:00.000Z",
      },
    ]);

    expect(
      sortCatalogEntries(datedEntries, progressMap, "chronology-asc").map((e) => e.id),
    ).toEqual(["a", "b", "c"]);
    expect(
      sortCatalogEntries(datedEntries, progressMap, "chronology-desc").map((e) => e.id),
    ).toEqual(["c", "b", "a"]);
    // Undated entry sorts cleanly after dated entries in release order
    expect(
      sortCatalogEntries(datedEntries, progressMap, "release-asc").map((e) => e.id),
    ).toEqual(["b", "a", "c"]);
    expect(
      sortCatalogEntries(datedEntries, progressMap, "release-desc").map((e) => e.id),
    ).toEqual(["a", "b", "c"]);
    expect(
      sortCatalogEntries(datedEntries, progressMap, "title-asc").map((e) => e.id),
    ).toEqual(["b", "c", "a"]);
    expect(
      sortCatalogEntries(datedEntries, progressMap, "watched-recent").map((e) => e.id),
    ).toEqual(["c", "b", "a"]);
    expect(
      sortCatalogEntries(datedEntries, progressMap, "status").map((e) => e.id),
    ).toEqual(["a", "b", "c"]);
  });

  it("groups timeline cleanly into 9 non-splitting era blocks in both directions", () => {
    const emptyMap = makeProgressMap([]);
    const ascGroups = groupEntriesByEra(CATALOG, CATALOG, emptyMap, true);
    const descGroups = groupEntriesByEra(CATALOG, CATALOG, emptyMap, false);

    expect(ascGroups).toHaveLength(9);
    expect(descGroups).toHaveLength(9);
    expect(ascGroups[0]?.era.id).toBe("ancient");
    expect(descGroups[0]?.era.id).toBe("multiverse-saga");
    expect(
      ascGroups.reduce((sum, g) => sum + g.entries.length, 0),
    ).toBe(179);
  });

  it("handles missing and duplicate chronological positions without inventing placement", () => {
    const emptyMap = makeProgressMap([]);
    const sampleCatalog: CatalogEntry[] = [
      { ...CATALOG[0]!, id: "c-2", title: "Beta", chronologyOrder: 20 },
      { ...CATALOG[1]!, id: "c-2-dup", title: "Alpha Tie", chronologyOrder: 20 },
      { ...CATALOG[2]!, id: "c-null-b", title: "Zulu Unclassified", chronologyOrder: null },
      { ...CATALOG[3]!, id: "c-null-a", title: "Alpha Unclassified", chronologyOrder: null },
      { ...CATALOG[4]!, id: "c-1", title: "First Entry", chronologyOrder: 10 },
    ];

    const sortedAsc = sortCatalogEntries(sampleCatalog, emptyMap, "chronology-asc");
    expect(sortedAsc.map((e) => e.id)).toEqual([
      "c-1",
      "c-2-dup",
      "c-2",
      "c-null-a",
      "c-null-b",
    ]);

    const sortedDesc = sortCatalogEntries(sampleCatalog, emptyMap, "chronology-desc");
    expect(sortedDesc.map((e) => e.id)).toEqual([
      "c-2-dup",
      "c-2",
      "c-1",
      "c-null-a",
      "c-null-b",
    ]);

    const eraGroups = groupEntriesByEra(sampleCatalog, sampleCatalog, emptyMap, true);
    const unclassified = getUnclassifiedChronologyEntries(sampleCatalog);
    const posMap = getChronologicalPositionMap(sampleCatalog);

    expect(eraGroups.reduce((n, g) => n + g.entries.length, 0)).toBe(3);
    expect(unclassified.map((e) => e.id)).toEqual(["c-null-a", "c-null-b"]);
    expect(posMap.get("c-1")).toBe(1);
    expect(posMap.has("c-null-a")).toBe(false);

    const onlyUnclassified = filterCatalogEntries(sampleCatalog, emptyMap, {
      ...DEFAULT_CATALOG_FILTERS,
      chronologyStatus: "unclassified",
    });
    expect(onlyUnclassified.map((e) => e.id)).toEqual(["c-null-b", "c-null-a"]);
    expect(
      sortCatalogEntries(onlyUnclassified, emptyMap, "chronology-asc").map((e) => e.id),
    ).toEqual(["c-null-a", "c-null-b"]);
  });

  it("matches alternate titles, descriptions, phase, saga, special punctuation, diacritics, and ignores internal IDs", () => {
    const emptyMap = makeProgressMap([]);
    const syntheticCatalog: CatalogEntry[] = [
      {
        ...CATALOG[0]!,
        id: "internal-secret-id-xyz",
        title: "Marvel’s Agents of S.H.I.E.L.D.",
        legacyTitles: ["Agents of SHIELD Season 1"],
        description: "Phil Coulson leads a tactical café mission in Tahiti.",
        phase: "Phase Two",
        saga: "Infinity Saga",
        releaseYear: 2013,
      },
      ...CATALOG.slice(1, 5),
    ];

    expect(
      filterCatalogEntries(syntheticCatalog, emptyMap, {
        ...DEFAULT_CATALOG_FILTERS,
        search: "agents of shield",
      })[0]?.id,
    ).toBe("internal-secret-id-xyz");

    expect(
      filterCatalogEntries(syntheticCatalog, emptyMap, {
        ...DEFAULT_CATALOG_FILTERS,
        search: "tactical cafe",
      })[0]?.id,
    ).toBe("internal-secret-id-xyz");

    expect(
      filterCatalogEntries(syntheticCatalog, emptyMap, {
        ...DEFAULT_CATALOG_FILTERS,
        search: "Infinity Saga",
      })[0]?.id,
    ).toBe("internal-secret-id-xyz");

    // Non-matching symbol-only query returns zero entries
    expect(
      filterCatalogEntries(syntheticCatalog, emptyMap, {
        ...DEFAULT_CATALOG_FILTERS,
        search: "!!!",
      }),
    ).toHaveLength(0);

    // Internal ID token does not match when not part of visible metadata
    expect(
      filterCatalogEntries(syntheticCatalog, emptyMap, {
        ...DEFAULT_CATALOG_FILTERS,
        search: "internal-secret-id-xyz",
      }),
    ).toHaveLength(0);
  });

  it("filters by release year spans, release medium, phase, saga, and groups release order independently of story chronology", () => {
    const progressMap = makeProgressMap([
      {
        entryId: "film-iron-man",
        status: "completed",
        completedAt: "2026-12-20T00:00:00.000Z",
        updatedAt: "2026-12-20T00:00:00.000Z",
      },
    ]);

    // Combined filter: Film + Unwatched + Multiverse Saga + Release 2021-2025 + Theatrical
    const filtered = filterCatalogEntries(CATALOG, progressMap, {
      ...DEFAULT_CATALOG_FILTERS,
      status: "not_started",
      eraId: "multiverse-saga",
      selectedTypes: ["Film"],
      releaseYearFilter: "2021-2025",
      releaseMedium: "theatrical",
    });
    expect(filtered.length).toBeGreaterThan(5);
    expect(
      filtered.every(
        (e) =>
          e.eraId === "multiverse-saga" &&
          e.type === "Film" &&
          e.releaseType === "theatrical" &&
          e.releaseYear !== null &&
          e.releaseYear >= 2021 &&
          e.releaseYear <= 2025,
      ),
    ).toBe(true);

    // Watched-first vs Unwatched-first deterministic sorting
    const ironMan = CATALOG.find((e) => e.id === "film-iron-man")!;
    const hulk = CATALOG.find((e) => e.id === "film-the-incredible-hulk")!;
    expect(
      sortCatalogEntries([hulk, ironMan], progressMap, "watched-first").map((e) => e.id),
    ).toEqual(["film-iron-man", "film-the-incredible-hulk"]);
    expect(
      sortCatalogEntries([ironMan, hulk], progressMap, "unwatched-first").map((e) => e.id),
    ).toEqual(["film-the-incredible-hulk", "film-iron-man"]);

    // Release year grouping places 1992 (X-Men TAS) before 2025 (Eyes of Wakanda)
    const releaseGroupsAsc = groupEntriesByReleaseYear(CATALOG, CATALOG, progressMap, true);
    expect(releaseGroupsAsc[0]?.year).toBe(1992);
    expect(releaseGroupsAsc[0]?.entries[0]?.title).toBe("X-Men: The Animated Series");

    // Composite "upcoming" filter matches Dashboard upcomingEntries count (the 2 announced 2027 entries)
    const upcomingFiltered = filterCatalogEntries(CATALOG, progressMap, {
      ...DEFAULT_CATALOG_FILTERS,
      releaseStatus: "upcoming",
    });
    const dashboardStats = calculateDashboardStats(CATALOG, progressMap, [], {
      showSpeculativeEntries: false,
    });
    expect(upcomingFiltered).toHaveLength(2);
    expect(dashboardStats.upcomingEntries).toHaveLength(2);
    expect(upcomingFiltered.map((e) => e.id).sort()).toEqual([
      "film-avengers-secret-wars",
      "tv-series-daredevil-born-again-season-3",
    ]);
  });
});
