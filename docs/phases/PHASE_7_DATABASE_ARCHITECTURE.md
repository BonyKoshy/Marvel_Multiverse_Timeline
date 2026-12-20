# Phase 7 Database Architecture — Marvel Multiverse Viewing Tracker

**Database Engine:** IndexedDB via Dexie (`dexie` + `dexie-react-hooks`)  
**Database Name:** `marvel-multiverse-tracker`  
**Current Schema Version:** `2` (`CURRENT_DB_VERSION = 2`)

---

## 1. Source-of-Truth Separation

| Layer | Authoritative Store | Ownership / Mutability |
| --- | --- | --- |
| **Canonical Catalog (`179` entries)** | `src/data/catalog.ts` (`src/data/entries/*.ts`) | Immutable build-time TypeScript constants synced 1:1 with `data.js`. |
| **User Persistent Data** | IndexedDB (`MarvelTrackerDB` v2) via `src/db/*` | Single source of truth for progress, custom entries, append-only viewing events, watch queue, preferences, and schema/migration metadata. |
| **Transient UI / Filter State** | Zustand (`useFilterStore`, `useUiStore`) | Non-persisted session state (search, filters, sort order, timeline mode, active drawers). |
| **Boot Theme Fast-Paint Cache** | `localStorage["marvel-tracker-theme"]` | Read-before-paint cache aligned with authoritative Dexie `preferences.theme`. Legacy `"color-theme"` is never mutated post-migration. |
| **Derived Metrics & Analytics** | `src/domain/selectors.ts` (`calculateDashboardStats`, `groupEntriesByEra`) | Pure functions computed deterministically from catalog + `progressMap` + `queue` (never persisted as redundant counters). |

---

## 2. Dexie Schema v2 Table & Indexing Strategy

| Table | Primary Key | Secondary Indexes | Stored Model | Purpose |
| --- | --- | --- | --- | --- |
| `progress` | `entryId` | `status`, `completedAt`, `updatedAt`, `isFavorite` | `UserProgress` | Current viewing status, watch date, rating (`1..5`), favorite flag, episodic progress, personal notes. |
| `customEntries` | `id` | `title`, `type`, `eraId`, `universe`, `chronologyOrder`, `createdAt`, `updatedAt` | `CustomCatalogEntry` | User-defined custom entries (`isCustom: true`), collision-checked against `CATALOG_BY_ID`. |
| `viewingEvents` | `id` | `contentId`, `eventType`, `occurredAt`, `createdAt`, `source` | `ViewingEvent` | Append-only historical log of `"watched"`, `"rewatched"`, and `"unwatched"` actions. Never cleared by normal unwatch actions. |
| `queue` | `entryId` | `position` | `QueueItem` | User's manually pinned Up Next queue preserving drag/insertion position. |
| `preferences` | `id` (`"singleton"`) | — | `UserPreferences` | Authoritative theme, default card density, rank label toggle, celebration flag, speculative flag. |
| `meta` | `key` | — | `MetaRecord` | Records `legacyMigrationV1`, `schemaUpgradeV2`, `schemaHistoryV2`, `orphanedRecordsReport`, and `lastBackupRestore`. |

---

## 3. Repository, Validation & Error-Handling Boundaries

- **Separation from UI (`src/db/repositories.ts`):** UI components never access `db.*` tables directly; all reads flow through reactive `useLiveQuery` hooks inside `CatalogDataProvider`, and all writes route through typed repository transactions.
- **Persistence Boundary Validation (`src/data/schemas.ts`):** Every `UserProgress`, `CustomCatalogEntry`, `ViewingEvent`, `UserPreferences`, and `BackupPayload` is parsed with Zod before writing. Invalid ratings (`rating < 1` or `> 5`), unknown entry IDs, or canonical ID collisions throw `DataValidationError`.
- **Transactional Atomicity:** Multi-record mutations (`setViewingStatus`, `recordRewatch`, `bulkSetViewingStatus`, `deleteCustomEntry`, `restoreBackupPayload`, `reconcileOrphanedProgressRecord`, `runLegacyMigration`) run inside explicit `instance.transaction("rw", [...tables], ...)` scopes so partial updates automatically abort.
- **UI Error Surfacing (`CatalogDataProvider` & callers):** Every provider mutation returns `boolean` (or `>= 0` count for bulk updates), captures `DataValidationError` / `QuotaExceededError` / storage failures, updates `error`, displays `showErrorToast`, and prevents success confirmation toasts from appearing after failed writes.
- **Degraded Storage Fallback:** If IndexedDB fails to open (restricted private mode), `CatalogDataProvider` safely falls back to Zod-validated React memory state while displaying an explicit persistent Storage Warning alert banner (`role="alert"`) and keeping JSON export available.
