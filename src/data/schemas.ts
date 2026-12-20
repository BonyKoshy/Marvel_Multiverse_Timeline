import { z } from "zod";
import { BACKUP_APP_NAME, BACKUP_SCHEMA_VERSION } from "@/types/backup";

export const MediaFormatSchema = z.enum([
  "Film",
  "TV Series",
  "Animated Series",
  "Animated Film",
  "Animated Short",
  "Short",
  "Special",
  "Digital",
  "Comic",
]);

export const EraIdSchema = z.enum([
  "ancient",
  "wwii",
  "foundations",
  "1990s",
  "pre-mcu-legacy",
  "mcu-phase-one",
  "mcu-phase-two",
  "mcu-phase-three",
  "multiverse-saga",
]);

export const ReleaseStatusSchema = z.enum([
  "released",
  "confirmed_upcoming",
  "announced_tbd",
  "speculative",
]);

export const ReleaseDatePrecisionSchema = z.enum([
  "exact",
  "month",
  "year",
  "unknown",
]);

export const ReleaseVerificationStatusSchema = z.enum([
  "verified",
  "cross_verified",
  "estimated",
  "announced",
  "unknown",
  "not_applicable",
]);

export const ReleaseMediumTypeSchema = z.enum([
  "theatrical",
  "streaming",
  "television",
  "special",
  "digital",
  "home_media",
  "print_comic",
  "digital_comic",
  "other",
]);

const EXACT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_DATE_RE = /^\d{4}-\d{2}$/;
const YEAR_DATE_RE = /^\d{4}$/;

export function isValidIsoCalendarDate(dateStr: string): boolean {
  if (!EXACT_DATE_RE.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
}

export function isValidIsoMonthDate(dateStr: string): boolean {
  if (!MONTH_DATE_RE.test(dateStr)) return false;
  const month = Number(dateStr.slice(5, 7));
  return month >= 1 && month <= 12;
}

const CatalogEntryBaseSchema = z.object({
  id: z.string().min(1, "Catalog entry id is required"),
  externalCatalogId: z.string().min(1).optional(),
  legacyTitles: z.array(z.string().min(1)).readonly().optional(),
  title: z.string().min(1, "Catalog entry title is required"),
  description: z.string().nullable(),
  type: MediaFormatSchema,
  eraId: EraIdSchema,
  eraLabel: z.string().min(1),
  phase: z.string().nullable(),
  saga: z.string().nullable(),
  universe: z.string().min(1),
  yearLabel: z.string().min(1),
  startYear: z.number().finite(),
  chronologyOrder: z.number().int().positive().nullable(),
  releaseYear: z.number().int().nullable(),
  releaseDate: z.string().nullable(),
  releaseDateType: ReleaseDatePrecisionSchema.optional(),
  releaseRegion: z.string().min(1).nullable().optional(),
  releaseType: ReleaseMediumTypeSchema.nullable().optional(),
  releaseDateSource: z.string().min(1).nullable().optional(),
  secondarySource: z.string().min(1).nullable().optional(),
  sourceUrl: z.string().url().nullable().optional(),
  verificationStatus: ReleaseVerificationStatusSchema.optional(),
  researchNotes: z.string().optional(),
  releaseStatus: ReleaseStatusSchema.optional(),
  totalEpisodes: z.number().int().positive().nullable(),
  runtimeMinutes: z.number().int().positive().nullable(),
  posterUrl: z.string().nullable(),
  tags: z.array(z.string().min(1)).readonly().optional(),
  timelineNote: z.string().optional(),
  isCustom: z.boolean().optional(),
});

function validateCatalogPrecisionDates(
  entry: {
    releaseDateType?: z.infer<typeof ReleaseDatePrecisionSchema>;
    releaseDate: string | null;
    releaseYear: number | null;
  },
  ctx: z.RefinementCtx,
) {
  const precision = entry.releaseDateType;
  const dateVal = entry.releaseDate;

  if (precision === "exact") {
    if (!dateVal || !isValidIsoCalendarDate(dateVal)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["releaseDate"],
        message: "releaseDate must be a valid YYYY-MM-DD calendar date for exact precision",
      });
    }
  } else if (precision === "month") {
    if (!dateVal || !isValidIsoMonthDate(dateVal)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["releaseDate"],
        message: "releaseDate must be a valid YYYY-MM string for month precision",
      });
    }
  } else if (precision === "year") {
    if (!dateVal || !YEAR_DATE_RE.test(dateVal)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["releaseDate"],
        message: "releaseDate must be YYYY for year precision",
      });
    }
  } else if (precision === "unknown") {
    if (dateVal !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["releaseDate"],
        message: "releaseDate must be null when releaseDateType is unknown",
      });
    }
  } else if (dateVal !== null) {
    if (
      !isValidIsoCalendarDate(dateVal) &&
      !isValidIsoMonthDate(dateVal) &&
      !YEAR_DATE_RE.test(dateVal)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["releaseDate"],
        message: "releaseDate must be YYYY-MM-DD, YYYY-MM, or YYYY",
      });
    }
  }

  if (dateVal !== null) {
    const derivedYear = Number(dateVal.slice(0, 4));
    if (entry.releaseYear !== derivedYear) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["releaseYear"],
        message: `releaseYear (${String(entry.releaseYear)}) must match year derived from releaseDate (${derivedYear})`,
      });
    }
  }
}

export const CatalogEntrySchema = CatalogEntryBaseSchema.superRefine(
  validateCatalogPrecisionDates,
);

export const CustomCatalogEntrySchema = CatalogEntryBaseSchema.extend({
  isCustom: z.literal(true),
  createdAt: z.string().datetime({ message: "createdAt must be an ISO timestamp" }),
  updatedAt: z.string().datetime({ message: "updatedAt must be an ISO timestamp" }),
}).superRefine(validateCatalogPrecisionDates);

const ProgressBaseFields = {
  entryId: z.string().min(1, "entryId is required"),
  updatedAt: z.string().datetime({ message: "updatedAt must be an ISO timestamp" }),
  episodesCompleted: z.number().int().min(0).nullable().optional(),
  unitProgressNote: z.string().max(200).nullable().optional(),
  rating: z.number().min(1).max(5).nullable().optional(),
  isFavorite: z.boolean().optional(),
  notes: z.string().max(5000).nullable().optional(),
};

export const UserProgressSchema = z.discriminatedUnion("status", [
  z.object({
    ...ProgressBaseFields,
    status: z.literal("not_started"),
    completedAt: z.null(),
  }),
  z.object({
    ...ProgressBaseFields,
    status: z.literal("in_progress"),
    completedAt: z.null(),
  }),
  z.object({
    ...ProgressBaseFields,
    status: z.literal("completed"),
    completedAt: z.string().datetime().nullable(),
  }),
]);

export const ViewingEventSchema = z.object({
  id: z.string().min(1, "ViewingEvent id is required"),
  contentId: z.string().min(1, "contentId is required"),
  eventType: z.enum(["watched", "rewatched", "unwatched"]),
  occurredAt: z.string().datetime({ message: "occurredAt must be an ISO timestamp" }),
  createdAt: z.string().datetime({ message: "createdAt must be an ISO timestamp" }),
  source: z.enum(["user_action", "migration", "backup_restore"]),
});

export const QueueItemSchema = z.object({
  entryId: z.string().min(1),
  addedAt: z.string().datetime(),
  position: z.number().int().min(0),
});

export const ThemePreferenceSchema = z.enum(["light", "dark", "system"]);
export const ViewModeSchema = z.enum(["list", "compact", "detailed"]);

export const UserPreferencesBodySchema = z.object({
  theme: ThemePreferenceSchema,
  defaultViewMode: ViewModeSchema,
  showRankLabels: z.boolean(),
  celebrationEffects: z.boolean(),
  showSpeculativeEntries: z.boolean(),
  updatedAt: z.string().datetime(),
});

export const UserPreferencesSchema = UserPreferencesBodySchema.extend({
  id: z.literal("singleton"),
});

export const BackupIntegritySchema = z.object({
  progressCount: z.number().int().nonnegative(),
  customEntryCount: z.number().int().nonnegative(),
  viewingEventCount: z.number().int().nonnegative(),
  queueCount: z.number().int().nonnegative(),
  digest: z.string().min(1),
});

/** Legacy Phase 3 export format (schemaVersion 2) retained for backwards-compatible imports. */
export const BackupPayloadV2Schema = z.object({
  schemaVersion: z.literal(2),
  exportedAt: z.string().datetime(),
  appName: z.literal(BACKUP_APP_NAME),
  entryCountSnapshot: z.number().int().nonnegative(),
  progress: z.array(UserProgressSchema),
  queue: z.array(QueueItemSchema),
  preferences: UserPreferencesBodySchema,
  unmappedLegacyKeys: z.array(z.string()).optional(),
});

/** Canonical Phase 7 backup format (schemaVersion 3). */
export const BackupPayloadSchema = z.object({
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string().datetime(),
  appName: z.literal(BACKUP_APP_NAME),
  appVersion: z.string().min(1),
  databaseSchemaVersion: z.number().int().positive(),
  entryCountSnapshot: z.number().int().nonnegative(),
  catalogReference: z.object({
    builtInEntryCount: z.number().int().nonnegative(),
    totalCatalogEntries: z.number().int().nonnegative(),
    customEntryCount: z.number().int().nonnegative(),
  }),
  progress: z.array(UserProgressSchema),
  customEntries: z.array(CustomCatalogEntrySchema),
  viewingEvents: z.array(ViewingEventSchema),
  queue: z.array(QueueItemSchema),
  preferences: UserPreferencesBodySchema,
  unmappedLegacyKeys: z.array(z.string()).optional(),
  integrity: BackupIntegritySchema,
});

export const LegacyWatchedItemsSchema = z.record(z.string(), z.unknown());

/**
 * Checks parsed JSON objects recursively for unsafe prototype-pollution keys
 * before validation or persistence.
 */
export function findUnsafeObjectKey(value: unknown, depth: number = 0): string | null {
  if (depth > 30 || value === null || typeof value !== "object") {
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findUnsafeObjectKey(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      return key;
    }
    const nested = findUnsafeObjectKey(obj[key], depth + 1);
    if (nested) return nested;
  }
  return null;
}

/**
 * Formats Zod validation issues into concise, user-facing diagnostics.
 */
export function formatZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join("; ");
}
