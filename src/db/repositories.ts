import { CATALOG_BY_ID } from "@/data/catalog";
import {
  CustomCatalogEntrySchema,
  UserPreferencesSchema,
  UserProgressSchema,
  ViewingEventSchema,
  formatZodError,
} from "@/data/schemas";
import type { CustomCatalogEntry, EraId } from "@/types/catalog";
import type {
  MigrationReport,
  QueueItem,
  SchemaMigrationRecord,
  UserPreferences,
  UserProgress,
  ViewingEvent,
  ViewingEventSource,
  ViewingEventType,
  WatchStatus,
} from "@/types/progress";
import type { ThemePreference } from "@/types/theme";
import { db, type MarvelTrackerDB } from "./database";
import { SCHEMA_HISTORY_KEY } from "./schemaMigrations";

export class DataValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataValidationError";
  }
}

let eventCounter = 0;

function generateEventId(): string {
  eventCounter += 1;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `evt-${crypto.randomUUID()}`;
  }
  return `evt-${Date.now()}-${eventCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultPreferences(
  theme: ThemePreference = "system",
  nowIso: string = new Date().toISOString(),
): UserPreferences {
  return {
    id: "singleton",
    theme,
    defaultViewMode: "list",
    showRankLabels: false,
    celebrationEffects: false,
    showSpeculativeEntries: false,
    updatedAt: nowIso,
  };
}

async function assertEntryAccessible(
  entryId: string,
  instance: MarvelTrackerDB,
): Promise<void> {
  if (CATALOG_BY_ID.has(entryId)) return;
  const custom = await instance.customEntries.get(entryId);
  if (!custom) {
    throw new DataValidationError(`Unknown catalog entryId "${entryId}"`);
  }
}

function createValidatedViewingEvent(
  contentId: string,
  eventType: ViewingEventType,
  occurredAt: string,
  source: ViewingEventSource = "user_action",
  createdAt: string = new Date().toISOString(),
): ViewingEvent {
  const candidate: ViewingEvent = {
    id: generateEventId(),
    contentId,
    eventType,
    occurredAt,
    createdAt,
    source,
  };
  const parsed = ViewingEventSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new DataValidationError(formatZodError(parsed.error));
  }
  return parsed.data;
}

export function buildProgressRecord(
  entryId: string,
  status: WatchStatus,
  existing: UserProgress | undefined,
  overrides: {
    episodesCompleted?: number | null;
    unitProgressNote?: string | null;
    rating?: number | null;
    isFavorite?: boolean;
    notes?: string | null;
    completedAt?: string | null;
  } = {},
  nowIso: string = new Date().toISOString(),
): UserProgress {
  const base = {
    entryId,
    updatedAt: nowIso,
    episodesCompleted:
      overrides.episodesCompleted !== undefined
        ? overrides.episodesCompleted
        : (existing?.episodesCompleted ?? null),
    unitProgressNote:
      overrides.unitProgressNote !== undefined
        ? overrides.unitProgressNote
        : (existing?.unitProgressNote ?? null),
    rating:
      overrides.rating !== undefined
        ? overrides.rating
        : (existing?.rating ?? null),
    isFavorite:
      overrides.isFavorite !== undefined
        ? overrides.isFavorite
        : (existing?.isFavorite ?? false),
    notes:
      overrides.notes !== undefined
        ? overrides.notes
        : (existing?.notes ?? null),
  };

  let candidate: UserProgress;
  if (status === "completed") {
    const resolvedCompletedAt =
      overrides.completedAt !== undefined
        ? overrides.completedAt
        : existing?.status === "completed"
          ? existing.completedAt
          : nowIso;
    candidate = {
      ...base,
      status: "completed",
      completedAt: resolvedCompletedAt,
    };
  } else if (status === "in_progress") {
    candidate = {
      ...base,
      status: "in_progress",
      completedAt: null,
    };
  } else {
    candidate = {
      ...base,
      status: "not_started",
      completedAt: null,
    };
  }

  const parsed = UserProgressSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new DataValidationError(formatZodError(parsed.error));
  }
  return parsed.data;
}

export async function getAllProgress(
  instance: MarvelTrackerDB = db,
): Promise<UserProgress[]> {
  return instance.progress.toArray();
}

export async function getEntryProgress(
  entryId: string,
  instance: MarvelTrackerDB = db,
): Promise<UserProgress | undefined> {
  return instance.progress.get(entryId);
}

export async function getFavoriteProgress(
  instance: MarvelTrackerDB = db,
): Promise<UserProgress[]> {
  return instance.progress.filter((item) => item.isFavorite === true).toArray();
}

export async function getCompletedProgress(
  instance: MarvelTrackerDB = db,
): Promise<UserProgress[]> {
  return instance.progress.where("status").equals("completed").toArray();
}

export async function getViewingEvents(
  instance: MarvelTrackerDB = db,
): Promise<ViewingEvent[]> {
  return instance.viewingEvents.orderBy("occurredAt").reverse().toArray();
}

export async function getEntryViewingEvents(
  contentId: string,
  instance: MarvelTrackerDB = db,
): Promise<ViewingEvent[]> {
  const rows = await instance.viewingEvents
    .where("contentId")
    .equals(contentId)
    .toArray();
  return rows.sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}

export async function setViewingStatus(
  entryId: string,
  status: WatchStatus,
  instance: MarvelTrackerDB = db,
): Promise<UserProgress> {
  const nowIso = new Date().toISOString();
  return instance.transaction(
    "rw",
    [instance.progress, instance.viewingEvents, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.progress.get(entryId);
      const next = buildProgressRecord(entryId, status, existing, {}, nowIso);
      await instance.progress.put(next);

      if (existing?.status !== "completed" && status === "completed") {
        const evt = createValidatedViewingEvent(
          entryId,
          "watched",
          next.status === "completed" && next.completedAt
            ? next.completedAt
            : nowIso,
          "user_action",
          nowIso,
        );
        await instance.viewingEvents.put(evt);
      } else if (existing?.status === "completed" && status !== "completed") {
        const evt = createValidatedViewingEvent(
          entryId,
          "unwatched",
          nowIso,
          "user_action",
          nowIso,
        );
        await instance.viewingEvents.put(evt);
      }

      return next;
    },
  );
}

/**
 * Records an explicit rewatch (or initial watch if no completed watch exists yet)
 * while keeping all prior viewing events intact.
 */
export async function recordRewatch(
  entryId: string,
  occurredAt: string = new Date().toISOString(),
  instance: MarvelTrackerDB = db,
): Promise<{ progress: UserProgress; event: ViewingEvent }> {
  const nowIso = new Date().toISOString();
  return instance.transaction(
    "rw",
    [instance.progress, instance.viewingEvents, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.progress.get(entryId);
      const priorEvents = await instance.viewingEvents
        .where("contentId")
        .equals(entryId)
        .filter((e) => e.eventType === "watched" || e.eventType === "rewatched")
        .count();

      const eventType: ViewingEventType =
        priorEvents > 0 || existing?.status === "completed"
          ? "rewatched"
          : "watched";

      const event = createValidatedViewingEvent(
        entryId,
        eventType,
        occurredAt,
        "user_action",
        nowIso,
      );
      await instance.viewingEvents.put(event);

      const next = buildProgressRecord(
        entryId,
        "completed",
        existing,
        { completedAt: occurredAt },
        nowIso,
      );
      await instance.progress.put(next);
      return { progress: next, event };
    },
  );
}

export async function updateEpisodeProgress(
  entryId: string,
  updates: {
    episodesCompleted?: number | null;
    unitProgressNote?: string | null;
    status?: WatchStatus;
  },
  instance: MarvelTrackerDB = db,
): Promise<UserProgress> {
  const nowIso = new Date().toISOString();
  return instance.transaction(
    "rw",
    [instance.progress, instance.viewingEvents, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.progress.get(entryId);
      const targetStatus: WatchStatus =
        updates.status ??
        (existing?.status === "completed" ? "completed" : "in_progress");
      const next = buildProgressRecord(
        entryId,
        targetStatus,
        existing,
        {
          episodesCompleted: updates.episodesCompleted,
          unitProgressNote: updates.unitProgressNote,
        },
        nowIso,
      );
      await instance.progress.put(next);

      if (existing?.status !== "completed" && targetStatus === "completed") {
        const evt = createValidatedViewingEvent(
          entryId,
          "watched",
          next.status === "completed" && next.completedAt
            ? next.completedAt
            : nowIso,
          "user_action",
          nowIso,
        );
        await instance.viewingEvents.put(evt);
      } else if (existing?.status === "completed" && targetStatus !== "completed") {
        const evt = createValidatedViewingEvent(
          entryId,
          "unwatched",
          nowIso,
          "user_action",
          nowIso,
        );
        await instance.viewingEvents.put(evt);
      }

      return next;
    },
  );
}

export async function updatePersonalRating(
  entryId: string,
  rating: number | null,
  instance: MarvelTrackerDB = db,
): Promise<UserProgress> {
  return instance.transaction(
    "rw",
    [instance.progress, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.progress.get(entryId);
      const next = buildProgressRecord(
        entryId,
        existing?.status ?? "not_started",
        existing,
        { rating },
      );
      await instance.progress.put(next);
      return next;
    },
  );
}

export async function toggleFavorite(
  entryId: string,
  explicitValue?: boolean,
  instance: MarvelTrackerDB = db,
): Promise<UserProgress> {
  return instance.transaction(
    "rw",
    [instance.progress, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.progress.get(entryId);
      const isFavorite =
        explicitValue !== undefined
          ? explicitValue
          : !(existing?.isFavorite ?? false);
      const next = buildProgressRecord(
        entryId,
        existing?.status ?? "not_started",
        existing,
        { isFavorite },
      );
      await instance.progress.put(next);
      return next;
    },
  );
}

export async function updateEntryNotes(
  entryId: string,
  notes: string | null,
  instance: MarvelTrackerDB = db,
): Promise<UserProgress> {
  return instance.transaction(
    "rw",
    [instance.progress, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.progress.get(entryId);
      const next = buildProgressRecord(
        entryId,
        existing?.status ?? "not_started",
        existing,
        { notes },
      );
      await instance.progress.put(next);
      return next;
    },
  );
}

export async function updateWatchDate(
  entryId: string,
  completedAt: string | null,
  instance: MarvelTrackerDB = db,
): Promise<UserProgress> {
  const nowIso = new Date().toISOString();
  return instance.transaction(
    "rw",
    [instance.progress, instance.viewingEvents, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.progress.get(entryId);
      const next = buildProgressRecord(
        entryId,
        "completed",
        existing,
        { completedAt },
        nowIso,
      );
      await instance.progress.put(next);

      if (existing?.status !== "completed" && completedAt) {
        const evt = createValidatedViewingEvent(
          entryId,
          "watched",
          completedAt,
          "user_action",
          nowIso,
        );
        await instance.viewingEvents.put(evt);
      }

      return next;
    },
  );
}

export async function bulkSetViewingStatus(
  entryIds: readonly string[],
  status: WatchStatus,
  instance: MarvelTrackerDB = db,
): Promise<number> {
  const nowIso = new Date().toISOString();
  return instance.transaction(
    "rw",
    [instance.progress, instance.viewingEvents, instance.customEntries],
    async () => {
      for (const id of entryIds) {
        await assertEntryAccessible(id, instance);
      }
      const existingRows = await instance.progress.bulkGet([...entryIds]);
      const records: UserProgress[] = [];
      const events: ViewingEvent[] = [];

      entryIds.forEach((entryId, index) => {
        const existing = existingRows[index];
        const next = buildProgressRecord(entryId, status, existing, {}, nowIso);
        records.push(next);

        if (existing?.status !== "completed" && status === "completed") {
          events.push(
            createValidatedViewingEvent(
              entryId,
              "watched",
              next.status === "completed" && next.completedAt
                ? next.completedAt
                : nowIso,
              "user_action",
              nowIso,
            ),
          );
        } else if (existing?.status === "completed" && status !== "completed") {
          events.push(
            createValidatedViewingEvent(
              entryId,
              "unwatched",
              nowIso,
              "user_action",
              nowIso,
            ),
          );
        }
      });

      await instance.progress.bulkPut(records);
      if (events.length > 0) {
        await instance.viewingEvents.bulkPut(events);
      }
      return records.length;
    },
  );
}

// =============================================================================
// Custom Content Entries CRUD (collision-protected against built-in catalog)
// =============================================================================

export interface CreateCustomEntryInput {
  id?: string;
  title: string;
  description?: string | null;
  type: CustomCatalogEntry["type"];
  eraId: EraId;
  eraLabel: string;
  phase?: string | null;
  saga?: string | null;
  universe: string;
  yearLabel: string;
  startYear: number;
  chronologyOrder?: number | null;
  releaseYear?: number | null;
  releaseDate?: string | null;
  releaseDateType?: CustomCatalogEntry["releaseDateType"];
  releaseRegion?: string | null;
  releaseType?: CustomCatalogEntry["releaseType"];
  verificationStatus?: CustomCatalogEntry["verificationStatus"];
  totalEpisodes?: number | null;
  runtimeMinutes?: number | null;
  posterUrl?: string | null;
  tags?: readonly string[];
  timelineNote?: string;
}

function buildCustomEntryId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `custom-${slug || "entry"}-${suffix}`;
}

export async function getCustomEntries(
  instance: MarvelTrackerDB = db,
): Promise<CustomCatalogEntry[]> {
  return instance.customEntries.toArray();
}

export async function getCustomEntryById(
  id: string,
  instance: MarvelTrackerDB = db,
): Promise<CustomCatalogEntry | undefined> {
  return instance.customEntries.get(id);
}

export async function createCustomEntry(
  input: CreateCustomEntryInput,
  instance: MarvelTrackerDB = db,
): Promise<CustomCatalogEntry> {
  const nowIso = new Date().toISOString();
  const id = input.id?.trim() || buildCustomEntryId(input.title);

  if (CATALOG_BY_ID.has(id)) {
    throw new DataValidationError(
      `Custom entry ID "${id}" collides with a canonical catalog entry`,
    );
  }

  return instance.transaction("rw", instance.customEntries, async () => {
    const existing = await instance.customEntries.get(id);
    if (existing) {
      throw new DataValidationError(`Duplicate custom entry ID "${id}"`);
    }

    const candidate: CustomCatalogEntry = {
      id,
      title: input.title,
      description: input.description ?? null,
      type: input.type,
      eraId: input.eraId,
      eraLabel: input.eraLabel,
      phase: input.phase ?? null,
      saga: input.saga ?? null,
      universe: input.universe,
      yearLabel: input.yearLabel,
      startYear: input.startYear,
      chronologyOrder: input.chronologyOrder ?? null,
      releaseYear: input.releaseYear ?? null,
      releaseDate: input.releaseDate ?? null,
      ...(input.releaseDateType ? { releaseDateType: input.releaseDateType } : {}),
      ...(input.releaseRegion !== undefined
        ? { releaseRegion: input.releaseRegion }
        : {}),
      ...(input.releaseType !== undefined ? { releaseType: input.releaseType } : {}),
      ...(input.verificationStatus
        ? { verificationStatus: input.verificationStatus }
        : {}),
      totalEpisodes: input.totalEpisodes ?? null,
      runtimeMinutes: input.runtimeMinutes ?? null,
      posterUrl: input.posterUrl ?? null,
      ...(input.tags ? { tags: [...input.tags] } : {}),
      ...(input.timelineNote ? { timelineNote: input.timelineNote } : {}),
      isCustom: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const parsed = CustomCatalogEntrySchema.safeParse(candidate);
    if (!parsed.success) {
      throw new DataValidationError(formatZodError(parsed.error));
    }

    await instance.customEntries.put(parsed.data);
    return parsed.data;
  });
}

export async function updateCustomEntry(
  id: string,
  patch: Partial<Omit<CreateCustomEntryInput, "id">>,
  instance: MarvelTrackerDB = db,
): Promise<CustomCatalogEntry> {
  if (CATALOG_BY_ID.has(id)) {
    throw new DataValidationError(`Cannot edit canonical entry "${id}" via custom entries`);
  }

  return instance.transaction("rw", instance.customEntries, async () => {
    const existing = await instance.customEntries.get(id);
    if (!existing) {
      throw new DataValidationError(`Custom entry "${id}" does not exist`);
    }

    const candidate: CustomCatalogEntry = {
      ...existing,
      ...patch,
      id: existing.id,
      isCustom: true,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const parsed = CustomCatalogEntrySchema.safeParse(candidate);
    if (!parsed.success) {
      throw new DataValidationError(formatZodError(parsed.error));
    }

    await instance.customEntries.put(parsed.data);
    return parsed.data;
  });
}

export async function deleteCustomEntry(
  id: string,
  options: { preserveProgress?: boolean; purgeEvents?: boolean } = {},
  instance: MarvelTrackerDB = db,
): Promise<void> {
  await instance.transaction(
    "rw",
    [instance.customEntries, instance.progress, instance.queue, instance.viewingEvents],
    async () => {
      await instance.customEntries.delete(id);
      await instance.queue.delete(id);
      if (!options.preserveProgress) {
        await instance.progress.delete(id);
      }
      if (options.purgeEvents) {
        await instance.viewingEvents.where("contentId").equals(id).delete();
      }
    },
  );
}

// =============================================================================
// Preferences, Queue, Reset & Metadata Queries
// =============================================================================

export async function getUserPreferences(
  instance: MarvelTrackerDB = db,
): Promise<UserPreferences> {
  const existing = await instance.preferences.get("singleton");
  if (existing) {
    return existing;
  }
  const defaults = createDefaultPreferences();
  await instance.preferences.put(defaults);
  return defaults;
}

export async function updateUserPreferences(
  patch: Partial<Omit<UserPreferences, "id" | "updatedAt">>,
  instance: MarvelTrackerDB = db,
): Promise<UserPreferences> {
  return instance.transaction("rw", instance.preferences, async () => {
    const current =
      (await instance.preferences.get("singleton")) ?? createDefaultPreferences();
    const candidate: UserPreferences = {
      ...current,
      ...patch,
      id: "singleton",
      updatedAt: new Date().toISOString(),
    };
    const parsed = UserPreferencesSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new DataValidationError(formatZodError(parsed.error));
    }
    await instance.preferences.put(parsed.data);
    return parsed.data;
  });
}

export async function getQueue(
  instance: MarvelTrackerDB = db,
): Promise<QueueItem[]> {
  return instance.queue.orderBy("position").toArray();
}

export async function addToQueue(
  entryId: string,
  instance: MarvelTrackerDB = db,
): Promise<QueueItem> {
  return instance.transaction(
    "rw",
    [instance.queue, instance.customEntries],
    async () => {
      await assertEntryAccessible(entryId, instance);
      const existing = await instance.queue.get(entryId);
      if (existing) return existing;
      const count = await instance.queue.count();
      const item: QueueItem = {
        entryId,
        addedAt: new Date().toISOString(),
        position: count,
      };
      await instance.queue.put(item);
      return item;
    },
  );
}

export async function removeFromQueue(
  entryId: string,
  instance: MarvelTrackerDB = db,
): Promise<void> {
  await instance.queue.delete(entryId);
}

export async function resetAllViewingData(
  instance: MarvelTrackerDB = db,
  options: { includeViewingEvents?: boolean; includeCustomEntries?: boolean } = {},
): Promise<void> {
  await instance.transaction(
    "rw",
    [instance.progress, instance.queue, instance.viewingEvents, instance.customEntries],
    async () => {
      await instance.progress.clear();
      await instance.queue.clear();
      if (options.includeViewingEvents) {
        await instance.viewingEvents.clear();
      }
      if (options.includeCustomEntries) {
        await instance.customEntries.clear();
      }
    },
  );
}

export async function getMigrationReport(
  instance: MarvelTrackerDB = db,
): Promise<MigrationReport | null> {
  const record = await instance.meta.get("legacyMigrationV1");
  return (record?.value as MigrationReport | undefined) ?? null;
}

export async function getSchemaMigrationRecord(
  instance: MarvelTrackerDB = db,
): Promise<SchemaMigrationRecord | null> {
  const record = await instance.meta.get(SCHEMA_HISTORY_KEY);
  return (record?.value as SchemaMigrationRecord | undefined) ?? null;
}
