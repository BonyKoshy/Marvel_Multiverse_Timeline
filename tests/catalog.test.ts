import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATALOG,
  CATALOG_BY_ID,
  CATALOG_COUNT,
  validateCatalogEntries,
} from "@/data/catalog";
import { UserProgressSchema } from "@/data/schemas";
import type { CatalogEntry } from "@/types/catalog";

interface RawLegacyEntry {
  era: string;
  title: string;
  type: string;
  universe: string;
  year: string;
  startYear: number;
}

function loadLegacyDataJs(): RawLegacyEntry[] {
  const dataPath = path.resolve(process.cwd(), "data.js");
  const rawCode = fs.readFileSync(dataPath, "utf8");
  return new Function(`${rawCode}; return marvelData;`)() as RawLegacyEntry[];
}

describe("Catalog Data & Zod Validation", () => {
  it("preserves all 179 entries with 1:1 parity against legacy data.js", () => {
    const legacy = loadLegacyDataJs();
    expect(legacy).toHaveLength(179);
    expect(CATALOG_COUNT).toBe(179);
    expect(CATALOG).toHaveLength(179);

    CATALOG.forEach((entry, index) => {
      const source = legacy[index];
      expect(source).toBeDefined();
      expect(entry.title).toBe(source?.title);
      expect(entry.type).toBe(source?.type);
      expect(entry.eraLabel).toBe(source?.era);
      expect(entry.universe).toBe(source?.universe);
      expect(entry.yearLabel).toBe(source?.year);
      expect(entry.startYear).toBe(source?.startYear);
    });
  });

  it("passes full Zod validation with zero duplicate IDs or chronology orders", () => {
    const result = validateCatalogEntries(CATALOG);
    expect(result.valid).toBe(true);
    expect(result.count).toBe(179);
    expect(result.errors).toEqual([]);
  });

  it("keeps Avengers: Doomsday as a standard released entry with verified metadata", () => {
    const doomsday = CATALOG_BY_ID.get("film-avengers-doomsday");
    expect(doomsday).toBeDefined();
    expect(doomsday?.externalCatalogId).toBe("mvm-177-avengers-doomsday");
    expect(doomsday?.title).toBe("Avengers: Doomsday");
    expect(doomsday?.type).toBe("Film");
    expect(doomsday?.eraLabel).toBe("Multiverse Saga");
    expect(doomsday?.universe).toBe("Earth-616");
    expect(doomsday?.yearLabel).toBe("2028");
    expect(doomsday?.startYear).toBe(2028);
    expect(doomsday?.releaseDate).toBe("2026-12-18");
    expect(doomsday?.releaseDateType).toBe("exact");
    expect(doomsday?.releaseYear).toBe(2026);
    expect(doomsday?.verificationStatus).toBe("verified");
    expect(doomsday?.releaseStatus).toBe("released");
    expect(doomsday?.description).toBeNull();
  });

  it("populates verified/partial release metadata while keeping unsupplied fields explicitly null", () => {
    let exactCount = 0;
    let monthCount = 0;
    let yearCount = 0;

    for (const entry of CATALOG) {
      expect(entry.description).toBeNull();
      expect(entry.posterUrl).toBeNull();
      expect(entry.totalEpisodes).toBeNull();
      expect(entry.runtimeMinutes).toBeNull();
      expect(entry.sourceUrl).toBeNull();
      expect(entry.releaseYear).not.toBeNull();
      expect(entry.releaseDate).not.toBeNull();

      if (entry.releaseDateType === "exact") exactCount++;
      else if (entry.releaseDateType === "month") monthCount++;
      else if (entry.releaseDateType === "year") yearCount++;
    }

    expect(exactCount).toBe(173);
    expect(monthCount).toBe(6);
    expect(yearCount).toBe(0);
  });

  it("rejects malformed or duplicate catalog entries", () => {
    const base = CATALOG[0]!;
    const badDuplicate: CatalogEntry = { ...base };
    const badDate: CatalogEntry = {
      ...base,
      id: "film-bad-date",
      chronologyOrder: 99999,
      releaseDateType: "exact",
      releaseDate: "2025-02-30",
      releaseYear: 2025,
    };
    const badYearMismatch: CatalogEntry = {
      ...base,
      id: "film-year-mismatch",
      chronologyOrder: 99998,
      releaseDateType: "exact",
      releaseDate: "2025-08-01",
      releaseYear: 2024,
    };

    const dupResult = validateCatalogEntries([base, badDuplicate]);
    expect(dupResult.valid).toBe(false);
    expect(dupResult.errors.some((e) => e.includes("Duplicate entry id"))).toBe(
      true,
    );

    const dateResult = validateCatalogEntries([badDate]);
    expect(dateResult.valid).toBe(false);
    expect(dateResult.errors.some((e) => e.includes("YYYY-MM-DD"))).toBe(true);

    const mismatchResult = validateCatalogEntries([badYearMismatch]);
    expect(mismatchResult.valid).toBe(false);
    expect(mismatchResult.errors.some((e) => e.includes("releaseYear"))).toBe(
      true,
    );
  });

  it("enforces discriminated union rules on UserProgress records", () => {
    const validCompleted = UserProgressSchema.safeParse({
      entryId: "film-iron-man",
      status: "completed",
      completedAt: null,
      updatedAt: "2026-12-20T10:00:00.000Z",
      rating: 5,
      isFavorite: true,
    });
    expect(validCompleted.success).toBe(true);

    const invalidNotStartedWithDate = UserProgressSchema.safeParse({
      entryId: "film-iron-man",
      status: "not_started",
      completedAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-20T10:00:00.000Z",
    });
    expect(invalidNotStartedWithDate.success).toBe(false);

    const invalidRating = UserProgressSchema.safeParse({
      entryId: "film-iron-man",
      status: "completed",
      completedAt: null,
      updatedAt: "2026-12-20T10:00:00.000Z",
      rating: 99,
    });
    expect(invalidRating.success).toBe(false);
  });
});
