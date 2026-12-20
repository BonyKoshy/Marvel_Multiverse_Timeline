# Phase 7 Persistence & Data Architecture Audit — Marvel Multiverse Viewing Tracker

**Audit Date:** December 20, 2026  
**Audited Repository State:** Post-Phase 5 (`src/db/*`, `src/app/CatalogDataProvider.tsx`, `src/app/ThemeProvider.tsx`, `src/data/*`, `src/types/*`, `data.js`)  
**Prerequisite Verification:** Audited every existing persistence module, schema, test suite, and UI write call site before making code changes.

---

## 1. Current Persistence Architecture & Storage Locations

| Storage Mechanism | Where Used | Current Contents / Purpose |
| --- | --- | --- |
| **IndexedDB (`marvel-multiverse-tracker`, Dexie `v1`)** | `src/db/database.ts`, `src/db/repositories.ts`, `src/app/CatalogDataProvider.tsx` | Authoritative runtime store for `progress` (table PK `entryId`), `queue` (PK `entryId`), `preferences` (PK `id = "singleton"`), and `meta` (PK `key`). |
| **`localStorage` (`watchedItems`, `watchedItems_legacy_backup`, `color-theme`, `analytics-collapsed`)** | `src/db/migration.ts`, `src/app/ThemeProvider.tsx` | Phase 0 legacy keys. `watchedItems` is read once by `runLegacyMigration`; `color-theme` is currently BOTH read and mutated by `ThemeProvider`. |
| **`localStorage` (`marvel-tracker-theme`, `marvel-tracker-sidebar-collapsed`, `marvel-tracker-migration-banner-dismissed`)** | `src/app/ThemeProvider.tsx`, `src/components/layout/AppShell.tsx`, `src/app/CatalogDataProvider.tsx` | UI theme fast-boot cache and ephemeral UI shell dismissal/collapse flags. |
| **Static TypeScript Modules (`src/data/entries/*.ts` + `src/data/catalog.ts`)** | `CATALOG`, `CATALOG_BY_ID`, `CATALOG_BY_ERA` | Frozen in-memory array of **179** canonical Marvel entries synced 1:1 with `data.js`. |
| **Zustand Stores (`useFilterStore`, `useUiStore`)** | `src/store/*` | Transient in-memory filter, sort, timeline mode, and drawer/dialog state (intentionally non-persistent). |
| **Fallback In-Memory State** | `src/app/CatalogDataProvider.tsx` | Fallback React state arrays (`memoryProgress`, `memoryQueue`, `memoryPrefs`) when IndexedDB fails to open. |

### Honest Implementation Status Note on Phase 6
- Route `/statistics` in `src/app/router.tsx` currently renders `FoundationStubPage`; Phase 6 charting UI (`StatisticsPage`) has not yet been implemented in this workspace.
- Currently, derived statistics (`calculateDashboardStats` in `src/domain/selectors.ts`) compute counts strictly from `CATALOG` + `progressMap` + `queue`, reading `progress.completedAt` for `recentlyWatched`.
- No dedicated historical viewing activity log exists yet.

---

## 2. Current Schema & Entities Inventory

### A. Catalog Entities (`CatalogEntry` in `src/types/catalog.ts`)
- Immutable identifiers: `id` (`"film-iron-man"`, `"film-avengers-doomsday"`, `"film-logan"`), optional `externalCatalogId` (`"mvm-*"`), optional `legacyTitles`.
- Canon metadata: `title`, `description` (`null`), `type` (9 `MediaFormat` values), `eraId` (9 eras), `eraLabel`, `phase` (`null`), `saga` (`null`), `universe` (23 realities), `yearLabel`, `startYear`, `chronologyOrder` (`10..1780`, with *Logan* at `1505`, nullable for unclassified entries).
- Release metadata (Phase 4.5): `releaseDate`, `releaseDateType` (`exact | month | year | unknown`), `releaseYear`, `releaseRegion`, `releaseType`, `releaseDateSource`, `secondarySource`, `sourceUrl`, `verificationStatus`, `researchNotes`, `releaseStatus`.
- **Gap:** No `CustomCatalogEntry` schema, Dexie store, validation, collision check, or persistence exists for user-created custom entries.

### B. User Progress & State (`src/types/progress.ts`)
- **`UserProgress`** (`entryId` PK, indexed `status`, `completedAt`, `updatedAt`, `isFavorite`): discriminated union across `not_started`, `in_progress`, `completed`. Includes `episodesCompleted`, `unitProgressNote`, `rating` (`1..5`), `isFavorite`, `notes` (`max 5000`), `completedAt` (`null` on legacy migrated rows).
- **`QueueItem`** (`entryId` PK, indexed `position`): `addedAt`, `position`.
- **`UserPreferences`** (`id = "singleton"` PK): `theme`, `defaultViewMode`, `showRankLabels`, `celebrationEffects`, `showSpeculativeEntries`, `updatedAt`.
- **`MetaRecord`** (`key` PK): currently stores `legacyMigrationV1` (`MigrationReport`).
- **Gap:** No append-only `ViewingEvent` history table exists. Setting an entry back to `not_started` or `in_progress` erases `completedAt`; re-watching overwrites `completedAt`, destroying genuine timeline activity needed for Phase 6 analytics.

### C. Existing Backup / Export / Import (`src/db/backup.ts`, `src/types/backup.ts`)
- Current `BackupPayload` (`schemaVersion: 2`) exports `{ schemaVersion, exportedAt, appName, entryCountSnapshot, progress, queue, preferences, unmappedLegacyKeys? }`.
- Supports JSON parsing, exact `schemaVersion === 2` enforcement, Zod validation, `replace` mode, and `updatedAt`-based whole-row `merge` mode.

---

## 3. Identified Data Integrity Risks & Persistence Gaps

1. **Duplicate / Competing Sources of Truth (`ThemeProvider` vs `db.preferences`):**
   - `ThemeProvider` writes both `marvel-tracker-theme` and legacy `color-theme` to `localStorage`, while `CatalogDataProvider` mirrors theme into `db.preferences`. Mutating legacy `color-theme` continuously after migration creates two competing sources of truth and dirties legacy state.
2. **Loss of Genuine Historical Viewing Activity (`completedAt` Overwrite):**
   - Unwatching wipes `completedAt = null`; rewatching replaces `completedAt`. Without an append-only `viewingEvents` store, Phase 6 analytics cannot distinguish newly watched entries from rewatches or preserve watch timestamps after an unwatch.
3. **Silent Filtering of Orphaned User Records:**
   - `CatalogDataProvider` (`if (CATALOG_BY_ID.has(row.entryId))`) silently excludes `progress` rows whose IDs aren't in `CATALOG_BY_ID`. `backup.ts` silently skips `unknown` entry IDs on import without checking `legacyTitles` or preserving/reporting orphaned records with a recovery path.
4. **No Schema Upgrade Migration Registry (`version(1)` Only):**
   - `MarvelTrackerDB` defines only `version(1)` with no `version(2)` upgrade path, no pre/post-migration record validation, and no schema-history log in `meta`.
5. **Backup & Restore Safety Limitations (`schemaVersion: 2`):**
   - Missing `appVersion`, `databaseSchemaVersion`, `customEntries`, `viewingEvents`, `catalogReference`, and integrity verification counts/checksum.
   - Missing input size guard, prototype-pollution key checks (`__proto__`, `constructor`), and duplicate ID detection within uploaded arrays.
   - Whole-row `resolveMergedProgress` overwrite can discard a saved `rating`, `isFavorite`, `notes`, or `unitProgressNote` when another copy has a newer `updatedAt` without those fields.
   - Missing dry-run diff preview (`previewBackupRestore`) before destructive `"replace"` commits.
6. **Silent Persistence Write Failure Risk in UI Callers:**
   - UI handlers (`WatchlistPage`, `TimelinePage`, `DashboardPage`, `CatalogToolbar`, `DetailDrawer`) invoke async write actions and display success toasts or ignore rejections without consistent `try/catch` gating or surfacing actionable write/quota failures.
7. **In-Memory Fallback Validation Gap:**
   - In `CatalogDataProvider.tsx`, fallback in-memory state updates do not pass through `UserProgressSchema` validation.

---

## 4. Recommended Target Persistence Architecture (Dexie v2)

1. **Single Authoritative Database (`MarvelTrackerDB` v2 in IndexedDB):**
   - Retain Dexie + IndexedDB and upgrade safely from `v1` → `v2` preserving all existing records.
   - Tables in `v2`:
     - `progress`: `"entryId, status, completedAt, updatedAt, isFavorite"`
     - `customEntries`: `"id, title, type, eraId, universe, chronologyOrder, createdAt, updatedAt"`
     - `viewingEvents`: `"id, contentId, eventType, occurredAt, createdAt, source"`
     - `queue`: `"entryId, position"`
     - `preferences`: `"id"`
     - `meta`: `"key"` (`legacyMigrationV1`, `schemaHistoryV2`, `lastIntegrityReport`)
2. **Controlled Upgrade & Migration Engine (`src/db/schemaMigrations.ts` & `src/db/migration.ts`):**
   - Versioned `.version(2).upgrade(...)` preserving `v1` user records and backfilling defaults.
   - Idempotent legacy `localStorage` migration preserving `watchedItems` and `color-theme` intact, avoiding overwriting newer IndexedDB rows, recording `analytics-collapsed` notice safely without mutating legacy keys, and verifying pre/post record integrity.
3. **Append-Only `ViewingEvent` Log:**
   - Recorded atomically inside Dexie `rw` transactions on `watched`, `rewatched`, and `unwatched` user actions without modifying or deleting prior historical events and without fabricating timestamps for undated legacy entries.
4. **Custom Entry & Referential Integrity Protection:**
   - Strict `CustomCatalogEntrySchema` preventing ID collisions with built-in catalog entries, validated repository CRUD, and non-destructive orphaned record detection/reconciliation (`orphanReport` / alias remapping via `CATALOG_BY_NORMALIZED_TITLE`).
5. **Versioned Backup Format v3 + Backwards-Compatible v2 Import:**
   - Exports `schemaVersion: 3` with `integrity` digest/counts, supports importing both `v2` and `v3` backups safely, blocks oversized/poisoned/duplicate-ID payloads, exposes `previewBackupRestore`, and performs field-preserving merge resolution.
6. **UI Error Boundary & Actionable Persistence Feedback:**
   - Gate UI success toasts strictly on verified persistence completion; surface storage/quota/validation errors via centralized error state and error toasts.

---

## 5. Files Planned for Modification / Creation in Phase 7

- **New:** `PHASE_7_PERSISTENCE_AUDIT.md`, `PHASE_7_DATABASE_ARCHITECTURE.md`, `PHASE_7_MIGRATION_GUIDE.md`, `PHASE_7_BACKUP_FORMAT.md`, `PHASE_7_IMPLEMENTATION_REPORT.md`, `src/db/schemaMigrations.ts`.
- **Modified:** `src/types/progress.ts`, `src/types/catalog.ts`, `src/types/backup.ts`, `src/data/schemas.ts`, `src/db/database.ts`, `src/db/repositories.ts`, `src/db/migration.ts`, `src/db/backup.ts`, `src/db/index.ts`, `src/app/ThemeProvider.tsx`, `src/app/CatalogDataProvider.tsx`, `src/app/App.tsx`, `src/components/ui/toastHelpers.ts`, and UI write handlers (`WatchlistPage.tsx`, `TimelinePage.tsx`, `DashboardPage.tsx`, `CatalogToolbar.tsx`, `DetailDrawer.tsx`), plus comprehensive tests under `tests/`.
