# Data Migration Plan — Marvel Multiverse Viewing Tracker

**Phase:** 1 (Planning Only — Do Not Execute Yet)  
**Source Baseline:** `data.js` (179 entries) + browser `localStorage` (`watchedItems`, `color-theme`, `analytics-collapsed`)

---

## 1. Existing Dataset Assessment (`data.js`)

Verified directly against `e:\Project\MCU\data.js`:

| Metric | Verified Value |
| --- | --- |
| Total entries | `179` |
| Schema keys (uniform across 100%) | `era`, `title`, `type`, `universe`, `year`, `startYear` |
| Missing / empty fields | `0` |
| Duplicate titles | `0` |
| Era count (contiguous blocks) | `9` (`Ancient` through `Multiverse Saga`) |
| Media formats | `9` (`Film`, `TV Series`, `Comic`, `Short`, `Animated Series`, `Digital`, `Special`, `Animated Film`, `Animated Short`) |
| Universe labels | `23` (mix of Earth-numbered, `Earth-616 Divergent`, `Earth-616/688B`, `Alternate Universe`, `Multiverse`, `TVA`) |
| `startYear` range | `-1260` to `2029` |
| `Avengers: Doomsday` index | `176` (`era: "Multiverse Saga"`, `type: "Film"`, `universe: "Earth-616"`, `year: "2028"`, `startYear: 2028`) |

### Verified Quirks & How Migration Handles Them
1. **`year` is in-universe time, NOT real-world release year:** Mapped strictly to `yearLabel`. `releaseYear` and `releaseDate` stay `null` unless populated later from verified external data (e.g., *Logan* has `startYear: 2029` even though it released in 2017).
2. **Non-monotonic `startYear` at index 127:** `Avengers: Endgame (Prologue)` (`era: "Multiverse Saga"`, `startYear: 2018`) follows `Helstrom (Season 1)` (`era: "MCU Phase Three"`, `startYear: 2020`). Migration preserves original `data.js` order via `chronologyOrder = (index + 1) * 10` (`10, 20, ..., 1790`), leaving room to insert future entries between existing ones without renumbering everything!
3. **5 `year` vs. `startYear` mismatches:** Preserved verbatim during migration; flagged for optional editorial review (`Captain America: First Vengeance`, `Your Friendly Neighborhood Spider-Man (S1–S2)`, `Deadpool & Wolverine`, `Wonder Man`, `VisionQuest`).
4. **Apostrophe mix:** 5 titles use curly apostrophes (`’`) and 2 use straight (`'`). Exact original titles are preserved in `title` (and normalized only during search/slugging/legacy lookup matching).
5. **Hardcoded `179` counts in Phase 0:** Found at `index.html:62, 82, 197, 466` and `js/main.js:779` — eliminated in the new React app because all counts derive dynamically from `catalog.length`.

---

## 2. Stable Identifier Strategy

Titles can have typos fixed or season formatting standardized later, so titles **must never** be primary keys.

### Deterministic Slug Rule
```ts
function generateEntryId(type: string, title: string): string {
  const raw = `${type}-${title}`
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "")     // strip curly/straight apostrophes
    .replace(/[\u2013\u2014]/g, "-")     // normalize en/em dashes
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return raw;
}
```

### Verification Result (Already Checked Against `data.js`)
- Generates **179 / 179 unique IDs** with **0 collisions**.
- Examples:
  - `Iron Man` (`Film`) → `"film-iron-man"`
  - `Agent Carter (Seasons 1-2)` (`TV Series`) → `"tv-series-agent-carter-seasons-1-2"`
  - `Agent Carter (One-Shot)` (`Short`) → `"short-agent-carter-one-shot"`
  - `Avengers: Doomsday` (`Film`) → `"film-avengers-doomsday"`
  - `X-Men ’97` (`Animated Series`) → `"animated-series-x-men-97"`
- **Immutability contract:** Once assigned and released, an entry's `id` is **permanent**. If a title is ever edited later, add the old title to `legacyTitles[]` so older backups still import cleanly.
- **Collision safety for future entries:** If a future remake/same-format duplicate title is added, append the release year (`film-fantastic-four-2025`) — enforced by the Zod catalog uniqueness test.

---

## 3. Existing `localStorage` Structure (Phase 0)

| Key | Format | Default / Absent Behavior | Migration Target |
| --- | --- | --- | --- |
| `watchedItems` | JSON object `{ [exactTitle: string]: true }` | `{}` | IndexedDB `progress` table (`status: "completed"`, `completedAt: null`, `updatedAt: nowIso`) |
| `color-theme` | `"dark"` \| `"light"` | OS `prefers-color-scheme` | IndexedDB `preferences.theme` (`"dark"` \| `"light"`, else `"system"`) |
| `analytics-collapsed` | `"true"` \| `"false"` | `"true"` | **Not migrated** (analytics is now a dedicated `/statistics` route, not a collapsible panel) |

---

## 4. Runtime Migration Algorithm (Zero Data Loss)

Runs once on app startup inside `src/db/migration.ts` **before** rendering user progress (fast: `< 15 ms`).

### Step-by-Step Flow
1. **Check migration flag:** Read `db.meta.get("legacyMigrationV1")`. If present and `completed === true`, skip migration.
2. **Detect legacy keys:** Check `localStorage.getItem("watchedItems")` and `localStorage.getItem("color-theme")` inside `try/catch`.
3. **If no legacy data exists:** Record `{ completed: true, migratedCount: 0, skipped: true }` in `db.meta` and proceed cleanly.
4. **Preserve raw safety snapshot BEFORE any writes:**
   - Copy raw string to `localStorage.setItem("watchedItems_legacy_backup", rawWatched)` (never delete the original `watchedItems` key automatically during the first version!).
5. **Parse & validate safely:**
   - `JSON.parse` wrapped in `try/catch` + Zod check (`z.record(z.string(), z.unknown())`).
   - If JSON is corrupted: log error, keep raw key intact, store `{ completed: false, error: "corrupt_json" }`, surface dismissible warning banner in UI with option to download raw string.
6. **Build lookup index for title matching:**
   - Pass 1 (Exact match): `entry.title === legacyTitle`
   - Pass 2 (Legacy alias match): `entry.legacyTitles?.includes(legacyTitle)`
   - Pass 3 (Normalized match): fold curly/straight apostrophes, en/em dashes, trim whitespace, lowercase
7. **Map truthy entries to `UserProgress`:**
   - Only migrate entries where `value === true`.
   - Set `status: "completed"`, `completedAt: null` (honest — original completion date unknown), `updatedAt: nowIso`.
   - **Never silently discard unmatched keys:** collect any legacy titles that fail all 3 lookup passes into `unmappedLegacyKeys: string[]`.
8. **Map theme preference:**
   - `"dark"` → `theme: "dark"`, `"light"` → `theme: "light"`, missing/other → `theme: "system"`.
9. **Atomic IndexedDB commit:**
   - Execute `db.transaction("rw", [db.progress, db.preferences, db.meta], ...)` using `bulkPut` (never overwriting newer existing IndexedDB records if somehow present).
   - Store full migration report in `db.meta`:
     ```ts
     {
       completed: true,
       migratedAt: nowIso,
       totalLegacyKeys: number,
       migratedCount: number,
       unmappedLegacyKeys: string[],
     }
     ```
10. **Notify user honestly:**
    - Show a one-time dismissible `MigrationBanner`:
      - All matched: *"Imported 42 watched entries from the previous version."*
      - Some unmatched: *"Imported 40 of 42 entries. 2 unrecognized titles were preserved in Settings → Legacy Migration."*

---

## 5. Dataset Conversion Script (One-Time Build-Time Task)

During implementation Phase 1 (Data Layer), run a small Node script (`scripts/convert-legacy-data.mjs`) to deterministically transform `e:\Project\MCU\data.js` into typed modules under `src/data/entries/*.ts`:
1. Parse `marvelData` without modifying `data.js`.
2. Assign `id` (`generateEntryId`), `eraId`, `eraLabel`, `yearLabel`, `startYear`, `chronologyOrder = (i + 1) * 10`.
3. Set `releaseYear: null`, `releaseDate: null`, `totalEpisodes: null`, `runtimeMinutes: null`, `posterUrl: null`.
4. Leave `releaseStatus` explicitly omitted or marked `"released"` only for verified historical entries — flag post-2026 / ambiguous entries in a human review list (never guess release dates!).
5. Write formatted TS files split by era group and run Zod schema test verifying exact count `179`, exact order, exact title/type/universe/year/startYear equality with `data.js`.

---

## 6. Data Backup & Restoration

### Export (`src/db/backup.ts`)
- Builds `BackupPayload` (`schemaVersion: 2`, `exportedAt`, `entryCountSnapshot`, `progress[]`, `queue[]`, `preferences`, `unmappedLegacyKeys`).
- Triggers download as `marvel-tracker-backup-YYYY-MM-DD.json`.
- Also offers a **Legacy Backup** download button in Settings if `watchedItems_legacy_backup` exists.

### Import (`src/db/backup.ts`)
- Validates uploaded JSON strictly with `BackupPayloadSchema` (Zod).
- Rejects malformed files cleanly without modifying IndexedDB.
- Displays preview dialog showing:
  - Entries in backup (`completed`, `in_progress`, `notes`, `queue` items).
  - Any `entryId` values not recognized in the current catalog (kept safely or flagged).
  - Choice of two modes:
    1. **Merge (Recommended default):** Keeps existing records; for conflicts, picks whichever record has the newer `updatedAt` (or keeps `completed` over `not_started` when timestamps tie).
    2. **Replace:** Atomically clears `progress` and `queue` and writes imported records (prompts to export current state first).

---

## 7. Validation Matrix (Automated Tests)

| Test Case | Expected Result |
| --- | --- |
| Clean first-time user (empty `localStorage`) | 0 progress, migration skipped cleanly, no banner |
| Legacy user with `watchedItems: { "Iron Man": true, "Avengers: Doomsday": true }` | Both migrated to `film-iron-man` and `film-avengers-doomsday` with `completedAt: null` |
| Legacy curly/straight apostrophe difference (`"Thor's Hammer"` vs `"Thor’s Hammer"`) | Matched via Pass 3 normalization |
| Legacy user with unknown/renamed key (`"Old Removed Title": true`) | Valid entries migrate; unknown key preserved in `unmappedLegacyKeys` and shown in Settings |
| Legacy corrupted JSON (`watchedItems: "{broken"`) | App loads safely without crashing; warning banner shown; raw string preserved |
| Legacy `color-theme: "light"` | Migrated to `preferences.theme = "light"` |
| Reload after migration | Migration flag prevents duplicate runs or overwriting new user progress |
| Import v2 backup (Merge & Replace) | Accurate counts, atomic transaction, invalid JSON rejected |

---

## 8. Rollback Strategy

1. **Git Safety Tag:** Before replacing root `index.html` or legacy files, create git tag `legacy-vanilla-v1` (and keep a branch `backup/phase0-baseline`).
2. **Non-Destructive `localStorage` Handling:** The new app **never deletes** `localStorage.watchedItems` or `localStorage.color-theme` automatically — it only reads them and creates `watchedItems_legacy_backup`. If a user reverts to the Phase 0 vanilla app on the same origin, their original progress is still intact!
3. **Export Before Reset:** Every destructive reset inside the new app offers a one-click JSON backup download immediately beforehand.
4. **Rollback Execution (Netlify):** Redeploy the `legacy-vanilla-v1` tag/commit from Netlify Deploys UI (`< 1 min` zero-downtime rollback).
