# Phase 7 Backup & Restoration Format Specification — Marvel Multiverse Viewing Tracker

**Current Export Format Version:** `3` (`BACKUP_SCHEMA_VERSION = 3`)  
**Supported Import Versions:** `2` (Phase 3 legacy exports, auto-upgraded safely) & `3` (Phase 7 canonical exports)  
**Default Filename:** `marvel-viewing-manager-backup-v3-YYYY-MM-DD.json`

---

## 1. JSON Structure (`schemaVersion: 3`)

```json
{
  "schemaVersion": 3,
  "exportedAt": "2026-12-20T14:00:00.000Z",
  "appName": "marvel-multiverse-tracker",
  "appVersion": "2.0.0-alpha.1",
  "databaseSchemaVersion": 2,
  "entryCountSnapshot": 179,
  "catalogReference": {
    "builtInEntryCount": 179,
    "totalCatalogEntries": 179,
    "customEntryCount": 0
  },
  "progress": [],
  "customEntries": [],
  "viewingEvents": [],
  "queue": [],
  "preferences": {
    "theme": "system",
    "defaultViewMode": "list",
    "showRankLabels": false,
    "celebrationEffects": false,
    "showSpeculativeEntries": false,
    "updatedAt": "2026-12-20T14:00:00.000Z"
  },
  "unmappedLegacyKeys": [],
  "integrity": {
    "progressCount": 0,
    "customEntryCount": 0,
    "viewingEventCount": 0,
    "queueCount": 0,
    "digest": "fnv1a-..."
  }
}
```

---

## 2. Export Behavior (`exportBackupPayload`)

- Reads all persisted user tables (`progress`, `customEntries`, `viewingEvents`, `queue`, `preferences`, `migrationReport`) inside IndexedDB.
- Computes canonical FNV-1a checksum (`computeCanonicalDigest`) across canonically sorted `progress`, `customEntries`, `viewingEvents`, and `queue`.
- Validates the complete output payload against `BackupPayloadSchema` before returning JSON text, guaranteeing exported files are always importable and never contain secrets or transient UI state.

---

## 3. Safe Import & Preview Pipeline

Implemented across `parseAndValidateBackupJson`, `previewBackupRestore`, and `restoreBackupPayload`:

1. **Size & Structure Check:** Rejects empty files or files exceeding `10 MB` (`MAX_BACKUP_BYTES`), parses JSON cleanly, and blocks dangerous prototype keys (`__proto__`, `constructor`, `prototype`).
2. **Version Detection & Compatibility:**
   - Accepts `schemaVersion: 3` directly after verifying all `integrity` counts and `digest` checksum.
   - Accepts legacy `schemaVersion: 2` (`BackupPayloadV2Schema`) and normalizes cleanly into `v3` in memory (`customEntries: []`, `viewingEvents: []`).
   - Rejects unknown or future versions (`schemaVersion !== 2 && schemaVersion !== 3`) with an explicit incompatibility error.
3. **Duplicate ID & Collision Detection:** Rejects files containing duplicate identifiers inside `progress`, `customEntries`, `viewingEvents`, or `queue`. Skips any incoming `customEntry` whose ID collides with canonical `CATALOG_BY_ID`, reporting colliding IDs explicitly.
4. **Unknown Reference Handling:** Any `progress`, `viewingEvents`, or `queue` record referencing an unrecognized `entryId` is excluded safely from persistence and surfaced in `skippedUnknownIds` without aborting valid records.
5. **Pre-Commit Preview (`previewBackupRestore`):** Computes exact counts for `newProgressCount`, `updatedProgressCount`, `conflictFieldCount`, `newCustomEntriesCount`, `newViewingEventsCount`, `newQueueItemsCount`, and destructive replacement scope (`willReplaceExistingCount`) before any DB mutation occurs.

---

## 4. Restore & Conflict Merge Rules

- **`replace` Mode (Full Restore):** Requires explicit caller confirmation, clears `progress`, `customEntries`, `viewingEvents`, and `queue` atomically inside a single `rw` transaction, writes validated payload records, replaces `preferences`, and verifies persisted counts post-write (`verifiedPostWrite: true`). Any pre-existing error leaves the transaction rolled back intact.
- **`merge` Mode (Conflict-Safe Merge):**
  - **Progress Status & `completedAt`:** Latest `updatedAt` wins cleanly; equal timestamps prioritize `completed > in_progress > not_started`.
  - **Ratings, Notes, Episode Progress & Favorites:** Non-null user annotations on either side are **never overwritten by `null`** from the other side. When both records carry differing non-null values, latest `updatedAt` resolves the conflict and increments `conflictsResolvedCount`. Favorites use boolean OR cleanly unless overwritten.
  - **Custom Entries:** Latest `updatedAt` updates custom entries with matching custom IDs; new custom IDs are added cleanly.
  - **Viewing Events:** Append-only union deduplicated by event `id` — zero historical viewing records are overwritten or dropped.
  - **Queue & Preferences:** Existing queue pins preserve order while new pins append cleanly; `preferences` updates only if incoming `updatedAt` is strictly newer.
