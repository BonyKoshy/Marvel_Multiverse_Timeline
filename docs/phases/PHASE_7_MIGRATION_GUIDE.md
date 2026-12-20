# Phase 7 Migration & Schema Versioning Guide — Marvel Multiverse Viewing Tracker

**Database Name:** `marvel-multiverse-tracker`  
**Supported IndexedDB Versions:** `v1` (Phase 3 baseline) → `v2` (Phase 7 current)  
**Legacy Storage Source:** Phase 0 `localStorage` (`watchedItems`, `color-theme`, `analytics-collapsed`)

---

## 1. Schema Version History & Sequential Upgrade Sequence

| Schema Version | Tables | Upgrade Actions & Guarantees |
| --- | --- | --- |
| **`v1`** (Legacy Phase 3) | `progress`, `queue`, `preferences`, `meta` | Baseline Dexie storage without `customEntries` or `viewingEvents`. |
| **`v2`** (Current Phase 7) | Adds `customEntries`, `viewingEvents` | `.version(2).upgrade(...)` runs inside an atomic IndexedDB upgrade transaction: preserves all `v1` rows verbatim, backfills omitted optional fields on `progress` (`isFavorite: false`, `rating: null`, `notes: null`, `episodesCompleted: null`, `unitProgressNote: null`), and writes `meta["schemaUpgradeV2"]`. |

### Post-Upgrade Verification (`verifyAndRecordDatabaseIntegrity`)
Every boot (and post-backup restore) validates all persisted tables against Zod (`UserProgressSchema`, `CustomCatalogEntrySchema`, `ViewingEventSchema`, `UserPreferencesSchema`), checks referential integrity against built-in `CATALOG_BY_ID` + `customEntries`, records non-destructive orphan diagnostics in `meta["orphanedRecordsReport"]`, and writes `meta["schemaHistoryV2"]`.

---

## 2. Legacy `localStorage` → IndexedDB Migration

Implemented cleanly in `src/db/migration.ts` (`runLegacyMigration`):

| Legacy Key | Target Location | Conflict & Mapping Rules |
| --- | --- | --- |
| `localStorage.watchedItems` (`Record<string, boolean>`) | `db.progress` (`status: "completed"`, `completedAt: null`) | Exact title match -> normalized diacritic/apostrophe/dash match (`CATALOG_BY_NORMALIZED_TITLE`). Entries with `false`/`null` are skipped; unknown titles stay listed in `unmappedLegacyKeys`; **existing DB rows are never overwritten**. |
| `localStorage.color-theme` (`"light" \| "dark"`) | `db.preferences.theme` | Applied only when preferences do not exist yet or remain `"system"`. Left read-only intact in `localStorage`. |
| `localStorage.analytics-collapsed` | Recorded in `MigrationReport.analyticsCollapsedDetected` | Informational legacy UI flag detected cleanly without mutating or deleting local storage. |

### Data Preservation & Non-Fabrication Safeguards
1. Before parsing or writing `watchedItems`, a raw snapshot is preserved under `localStorage["watchedItems_legacy_backup"]`.
2. Original `localStorage.watchedItems` and `localStorage.color-theme` are **never deleted** by the migration engine.
3. Prototype-pollution keys (`__proto__`, `constructor`, `prototype`) and malformed JSON abort safely with `status: "failed"` before modifying IndexedDB.
4. Migrated legacy items record `completedAt: null` and emit **zero fabricated historical `ViewingEvent` timestamps** because legacy `localStorage` did not record completion dates.
5. `meta["legacyMigrationV1"]` guarantees idempotency across subsequent sessions once `completed: true` is recorded.

---

## 3. Orphaned Records & Reconciliation Strategy

If any `progress` or `queue` row references an `entryId` missing from `CATALOG_BY_ID` and `customEntries`:
- The record is **never deleted silently**.
- `verifyAndRecordDatabaseIntegrity` logs the ID in `orphanedRecordsReport` (`meta`), attempting normalized title lookup for suggested recovery matches.
- Explicit user reconciliation (`reconcileOrphanedProgressRecord(oldId, targetId)`) transfers progress and queue pins inside a single `rw` transaction before cleaning the obsolete key.

---

## 4. Unsupported Scenarios & Failure Recovery

- Opening a database created by a newer incompatible schema (`version > CURRENT_DB_VERSION`) triggers Dexie `VersionError`; `CatalogDataProvider` catches this cleanly, avoids resetting/wiping the user's IndexedDB, switches to safe read-safe/in-memory warning mode, and instructs the user without data loss.
- Interrupted migrations roll back automatically via IndexedDB transaction semantics (`rw`). Failed migrations keep `completed: false` in `MigrationReport` so recovery can re-run cleanly.
