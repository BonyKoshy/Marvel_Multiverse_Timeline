import { z } from "zod";
import {
  MediaFormatSchema,
  ReleaseDatePrecisionSchema,
  ReleaseMediumTypeSchema,
  ReleaseVerificationStatusSchema,
  formatZodError,
  isValidIsoCalendarDate,
  isValidIsoMonthDate,
} from "@/data/schemas";
import { normalizeLookupText } from "@/domain/normalize";
import type { CatalogEntry } from "@/types/catalog";

export const SuppliedReleaseRecordSchema = z
  .object({
    catalogId: z.string().min(1, "catalogId is required"),
    originalOrder: z.number().int().positive().optional(),
    title: z.string().min(1, "title is required"),
    chronologicalTimeframe: z.string().min(1).optional(),
    contentType: MediaFormatSchema,
    universe: z.string().min(1).optional(),
    era: z.string().min(1).optional(),
    releaseDate: z.string().nullable(),
    releaseDateType: ReleaseDatePrecisionSchema,
    releaseYear: z.number().int().nullable(),
    releaseRegion: z.string().min(1).nullable(),
    releaseType: ReleaseMediumTypeSchema.nullable(),
    releaseDateSource: z.string().min(1, "Primary source attribution is required").nullable(),
    secondarySource: z.string().min(1).nullable().optional(),
    sourceUrl: z.string().url().nullable().optional(),
    verificationStatus: ReleaseVerificationStatusSchema,
    researchNotes: z.string().optional(),
  })
  .superRefine((record, ctx) => {
    const d = record.releaseDate;
    if (record.releaseDateType === "exact") {
      if (!d || !isValidIsoCalendarDate(d)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["releaseDate"],
          message: `Invalid exact releaseDate "${String(d)}"`,
        });
      }
    } else if (record.releaseDateType === "month") {
      if (!d || !isValidIsoMonthDate(d)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["releaseDate"],
          message: `Invalid month releaseDate "${String(d)}"`,
        });
      }
    } else if (record.releaseDateType === "year") {
      if (!d || !/^\d{4}$/.test(d)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["releaseDate"],
          message: `Invalid year releaseDate "${String(d)}"`,
        });
      }
    } else if (record.releaseDateType === "unknown") {
      if (d !== null || record.releaseYear !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["releaseDate"],
          message: "Unknown precision requires releaseDate and releaseYear to be null",
        });
      }
    }

    if (d !== null) {
      const derived = Number(d.slice(0, 4));
      if (record.releaseYear !== derived) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["releaseYear"],
          message: `releaseYear ${String(record.releaseYear)} mismatches releaseDate ${d}`,
        });
      }
    }
  });

export type SuppliedReleaseRecord = z.infer<typeof SuppliedReleaseRecordSchema>;

export interface MetadataConflict {
  catalogId: string;
  suppliedCatalogId: string;
  field: string;
  existingValue: string | number;
  suppliedValue: string | number;
}

export interface EnrichmentReport {
  existingCount: number;
  suppliedCount: number;
  matchedCount: number;
  unmatchedRecords: { index: number; catalogId: string; title: string }[];
  duplicateIds: string[];
  invalidRecords: { index: number; catalogId?: string; reason: string }[];
  conflicts: MetadataConflict[];
  precisionCounts: Record<string, number>;
  verificationCounts: Record<string, number>;
  enrichedEntries: CatalogEntry[];
}

export function validateSuppliedRecord(
  input: unknown,
): { ok: true; record: SuppliedReleaseRecord } | { ok: false; error: string } {
  const parsed = SuppliedReleaseRecordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: formatZodError(parsed.error) };
  }
  return { ok: true, record: parsed.data };
}

/**
 * Matches supplied metadata records against an immutable existing catalog
 * (ID / externalCatalogId first, normalized title + content type fallback),
 * rejecting invalid dates and reporting duplicates, unmatched rows, and conflicts.
 */
export function matchAndEnrichCatalog(
  existingCatalog: readonly CatalogEntry[],
  suppliedInputs: readonly unknown[],
): EnrichmentReport {
  const byId = new Map<string, CatalogEntry>();
  const byExternalId = new Map<string, CatalogEntry>();
  const byTypeAndTitle = new Map<string, CatalogEntry>();

  for (const entry of existingCatalog) {
    byId.set(entry.id, entry);
    if (entry.externalCatalogId) {
      byExternalId.set(entry.externalCatalogId, entry);
    }
    byTypeAndTitle.set(
      `${entry.type}::${normalizeLookupText(entry.title)}`,
      entry,
    );
  }

  const seenSuppliedIds = new Set<string>();
  const matchedEntryIds = new Set<string>();
  const duplicateIds: string[] = [];
  const unmatchedRecords: EnrichmentReport["unmatchedRecords"] = [];
  const invalidRecords: EnrichmentReport["invalidRecords"] = [];
  const conflicts: MetadataConflict[] = [];
  const precisionCounts: Record<string, number> = {
    exact: 0,
    month: 0,
    year: 0,
    unknown: 0,
  };
  const verificationCounts: Record<string, number> = {};

  const enrichedMap = new Map<string, CatalogEntry>(
    existingCatalog.map((entry) => [entry.id, entry]),
  );

  suppliedInputs.forEach((raw, index) => {
    const validated = validateSuppliedRecord(raw);
    if (!validated.ok) {
      const candidateId =
        typeof raw === "object" && raw !== null && "catalogId" in raw
          ? String((raw as { catalogId?: unknown }).catalogId ?? "")
          : undefined;
      invalidRecords.push({ index, catalogId: candidateId, reason: validated.error });
      return;
    }

    const rec = validated.record;
    if (seenSuppliedIds.has(rec.catalogId)) {
      duplicateIds.push(rec.catalogId);
      return;
    }
    seenSuppliedIds.add(rec.catalogId);

    const match =
      byId.get(rec.catalogId) ??
      byExternalId.get(rec.catalogId) ??
      byTypeAndTitle.get(
        `${rec.contentType}::${normalizeLookupText(rec.title)}`,
      );

    if (!match) {
      unmatchedRecords.push({
        index,
        catalogId: rec.catalogId,
        title: rec.title,
      });
      return;
    }

    if (matchedEntryIds.has(match.id)) {
      duplicateIds.push(rec.catalogId);
      return;
    }
    matchedEntryIds.add(match.id);

    if (rec.chronologicalTimeframe && rec.chronologicalTimeframe !== match.yearLabel) {
      conflicts.push({
        catalogId: match.id,
        suppliedCatalogId: rec.catalogId,
        field: "yearLabel",
        existingValue: match.yearLabel,
        suppliedValue: rec.chronologicalTimeframe,
      });
    }
    if (rec.universe && rec.universe !== match.universe) {
      conflicts.push({
        catalogId: match.id,
        suppliedCatalogId: rec.catalogId,
        field: "universe",
        existingValue: match.universe,
        suppliedValue: rec.universe,
      });
    }
    if (rec.era && rec.era !== match.eraLabel) {
      conflicts.push({
        catalogId: match.id,
        suppliedCatalogId: rec.catalogId,
        field: "eraLabel",
        existingValue: match.eraLabel,
        suppliedValue: rec.era,
      });
    }

    precisionCounts[rec.releaseDateType] =
      (precisionCounts[rec.releaseDateType] ?? 0) + 1;
    verificationCounts[rec.verificationStatus] =
      (verificationCounts[rec.verificationStatus] ?? 0) + 1;

    const releaseStatus =
      rec.verificationStatus === "announced"
        ? rec.releaseDateType === "exact" || rec.releaseDateType === "month"
          ? ("confirmed_upcoming" as const)
          : ("announced_tbd" as const)
        : rec.verificationStatus === "verified" ||
            rec.verificationStatus === "cross_verified" ||
            rec.verificationStatus === "estimated"
          ? ("released" as const)
          : match.releaseStatus;

    enrichedMap.set(match.id, {
      ...match,
      externalCatalogId: rec.catalogId,
      releaseDate: rec.releaseDate,
      releaseDateType: rec.releaseDateType,
      releaseYear: rec.releaseYear,
      releaseRegion: rec.releaseRegion,
      releaseType: rec.releaseType,
      releaseDateSource: rec.releaseDateSource,
      secondarySource: rec.secondarySource ?? null,
      sourceUrl: rec.sourceUrl ?? null,
      verificationStatus: rec.verificationStatus,
      researchNotes: rec.researchNotes,
      releaseStatus,
    });
  });

  const enrichedEntries = existingCatalog.map(
    (entry) => enrichedMap.get(entry.id) ?? entry,
  );

  return {
    existingCount: existingCatalog.length,
    suppliedCount: suppliedInputs.length,
    matchedCount: matchedEntryIds.size,
    unmatchedRecords,
    duplicateIds,
    invalidRecords,
    conflicts,
    precisionCounts,
    verificationCounts,
    enrichedEntries,
  };
}
