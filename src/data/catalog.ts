import { z } from "zod";
import { ANCIENT_WWII_ENTRIES } from "@/data/entries/ancient-wwii";
import { FOUNDATIONS_1990S_ENTRIES } from "@/data/entries/foundations-1990s";
import { MCU_PHASES_1_3_ENTRIES } from "@/data/entries/mcu-phases-1-3";
import { MULTIVERSE_SAGA_ENTRIES } from "@/data/entries/multiverse-saga";
import { PRE_MCU_LEGACY_ENTRIES } from "@/data/entries/pre-mcu-legacy";
import { CANONICAL_ERAS, ERA_BY_ID } from "@/data/eras";
import { CatalogEntrySchema, formatZodError } from "@/data/schemas";
import { normalizeLookupText } from "@/domain/normalize";
import type { CatalogEntry, EraId } from "@/types/catalog";

const RAW_CATALOG: readonly CatalogEntry[] = [
  ...ANCIENT_WWII_ENTRIES,
  ...FOUNDATIONS_1990S_ENTRIES,
  ...PRE_MCU_LEGACY_ENTRIES,
  ...MCU_PHASES_1_3_ENTRIES,
  ...MULTIVERSE_SAGA_ENTRIES,
];

export interface CatalogValidationResult {
  valid: boolean;
  count: number;
  errors: string[];
}

export function validateCatalogEntries(
  entries: readonly CatalogEntry[],
): CatalogValidationResult {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const seenOrders = new Set<number>();
  const schema = z.array(CatalogEntrySchema);

  const parsed = schema.safeParse(entries);
  if (!parsed.success) {
    errors.push(formatZodError(parsed.error));
  }

  entries.forEach((entry, index) => {
    if (seenIds.has(entry.id)) {
      errors.push(`Duplicate entry id "${entry.id}" at index ${index}`);
    }
    seenIds.add(entry.id);

    if (entry.chronologyOrder !== null) {
      if (seenOrders.has(entry.chronologyOrder)) {
        errors.push(
          `Duplicate chronologyOrder ${entry.chronologyOrder} at index ${index}`,
        );
      }
      seenOrders.add(entry.chronologyOrder);
    }

    if (!ERA_BY_ID.has(entry.eraId)) {
      errors.push(`Unknown eraId "${entry.eraId}" on entry "${entry.id}"`);
    }
  });

  return {
    valid: errors.length === 0,
    count: entries.length,
    errors,
  };
}

export const CATALOG: readonly CatalogEntry[] = Object.freeze(
  [...RAW_CATALOG].sort((a, b) => {
    if (a.chronologyOrder === null && b.chronologyOrder === null) {
      return a.title.localeCompare(b.title);
    }
    if (a.chronologyOrder === null) return 1;
    if (b.chronologyOrder === null) return -1;
    const diff = a.chronologyOrder - b.chronologyOrder;
    return diff !== 0 ? diff : a.title.localeCompare(b.title);
  }),
);

export const CATALOG_COUNT = CATALOG.length;

export const CATALOG_BY_ID: ReadonlyMap<string, CatalogEntry> = new Map(
  CATALOG.map((entry) => [entry.id, entry]),
);

export const CATALOG_BY_EXACT_TITLE: ReadonlyMap<string, CatalogEntry> = new Map(
  CATALOG.map((entry) => [entry.title, entry]),
);

export const CATALOG_BY_NORMALIZED_TITLE: ReadonlyMap<string, CatalogEntry> = (() => {
  const map = new Map<string, CatalogEntry>();
  for (const entry of CATALOG) {
    const primary = normalizeLookupText(entry.title);
    if (!map.has(primary)) {
      map.set(primary, entry);
    }
    if (entry.legacyTitles) {
      for (const alias of entry.legacyTitles) {
        const normalizedAlias = normalizeLookupText(alias);
        if (!map.has(normalizedAlias)) {
          map.set(normalizedAlias, entry);
        }
      }
    }
  }
  return map;
})();

export const CATALOG_BY_ERA: ReadonlyMap<EraId, readonly CatalogEntry[]> = (() => {
  const grouped = new Map<EraId, CatalogEntry[]>();
  for (const era of CANONICAL_ERAS) {
    grouped.set(era.id, []);
  }
  for (const entry of CATALOG) {
    const bucket = grouped.get(entry.eraId);
    if (bucket) {
      bucket.push(entry);
    }
  }
  return grouped;
})();

export function getCatalogEntries(): readonly CatalogEntry[] {
  return CATALOG;
}

export function getCatalogEntryById(entryId: string): CatalogEntry | undefined {
  return CATALOG_BY_ID.get(entryId);
}

export function getCatalogEntriesByEra(eraId: EraId): readonly CatalogEntry[] {
  return CATALOG_BY_ERA.get(eraId) ?? [];
}
