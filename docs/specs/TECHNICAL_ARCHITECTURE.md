# Technical Architecture — Marvel Multiverse Viewing Tracker

**Phase:** 1 (Planning & Architecture — No Implementation)  
**Verified Against:** Phase 0 Baseline (`index.html`, `js/main.js`, `css/style.css`, `data.js`, `PROJECT_AUDIT.md`)

---

## 1. Technology Stack Evaluation & Final Recommendation

Every proposed technology from the redesign brief is evaluated for necessity, complexity, compatibility, and alternatives:

| Layer | Proposed | Verdict | Why / Alternatives / Complexity |
| --- | --- | :---: | --- |
| Frontend | **React 18/19** | **Recommended** | Eliminates manual DOM rebuilding and duplicated desktop/mobile sync in Phase 0. Component boundaries cleanly separate cards, drawers, filters, and views. *Alt:* Vanilla ES modules (lower overhead, harder to maintain complex views/drawers/state). *Complexity:* Low–Medium. |
| Language | **TypeScript (strict)** | **Recommended** | Prevents schema drift, catches missing fields across the 179+ entry catalog, guarantees safe migration typing. *Complexity:* Low. |
| Build Tool | **Vite** | **Recommended** | Zero-config fast dev server, strict bundling, eliminates Play CDN runtime Tailwind compilation and produces an offline-ready `dist/`. *Complexity:* Low. |
| Styling | **Tailwind CSS (v3/v4 build-time)** | **Recommended** | Reuses team familiarity from Phase 0 while switching from runtime CDN to compiled, tree-shaken CSS mapped to design-token variables. *Complexity:* Low. |
| UI Components | **shadcn/ui (Radix primitives)** | **Recommended (Selective)** | Accessible dialogs, drawers/sheets, popovers, dropdowns, tabs, and tooltips out of the box — solves every Phase 0 accessibility gap without heavy UI bloat. Copy only needed primitives (Button, Dialog, Sheet, Tabs, Popover, Select, Checkbox, Tooltip, Toast/Sonner). *Complexity:* Low. |
| Icons | **Lucide React** | **Recommended** | Replaces hand-coded inline SVG switch statements in `js/main.js` with consistent, tree-shakeable icons. *Complexity:* Very Low. |
| State Management | **Zustand** | **Recommended** | Tiny (~1 KB), zero-boilerplate store unifying filter state, UI state (active drawer/view), and reactive progress selectors across all views — eliminates manual desktop/mobile DOM syncing. *Alt:* React Context (causes broader re-renders on checkbox toggles). *Complexity:* Very Low. |
| Database | **IndexedDB** | **Recommended** | Structured, asynchronous, larger quota than `localStorage`, supports transactions for bulk updates/imports and schema versioning (`v1`, `v2`, …). *Alt:* `localStorage` alone (adequate at 179 items, weaker for future notes, episode progress, snapshots, and atomic migrations). |
| DB Wrapper | **Dexie (`dexie` + `dexie-react-hooks`)** | **Recommended** | Dramatically simplifies IndexedDB schema upgrades, typed tables, bulkPut, and reactive live queries. Small footprint and rock-solid browser support. *Complexity:* Low. |
| Charts | **Recharts** | **Recommended** | Idiomatic React chart library supporting responsive containers, dark/light theming via CSS vars, and clean accessible tooltips — cleaner in React than imperative Chart.js destroy/recreate workarounds. *Alt:* Chart.js (`react-chartjs-2`). *Complexity:* Low. |
| Validation | **Zod** | **Recommended** | Single validation layer for (a) build/test validation of the catalog dataset, (b) legacy `localStorage` migration, and (c) user-uploaded JSON backup imports. Prevents silent corruption. *Complexity:* Very Low. |
| Animation | **Motion (`framer-motion` / `motion`)** | **Optional / Defer** | CSS transitions + Radix `data-state` animations already handle 95% of drawers, dialogs, tabs, and progress bars at zero extra JS cost. Only add `motion` if list-layout transitions are genuinely needed. **Verdict: Start without `motion`; keep bundle lean.** |
| Routing | **React Router (HashRouter)** or **TanStack Router** | **Add `react-router-dom` (HashRouter or BrowserRouter + `_redirects`)** | *Not listed in original table — required for multi-section navigation.* `HashRouter` works cleanly on Netlify and static file hosting with zero config issues; `BrowserRouter` + Netlify `/* /index.html 200` `_redirects` gives clean URLs. Recommend **BrowserRouter + Netlify `_redirects`**. |
| Fonts | **`@fontsource/inter`** | **Recommended addition** | Bundles Inter locally (replaces duplicate Google Fonts CDN requests in Phase 0), zero external network dependency, eliminates FOUT. |
| Toast | **Sonner** (via shadcn/ui) | **Recommended addition** | Lightweight, accessible undo toasts for 1-click completion undo workflows. |
| Deployment | **Netlify** | **Recommended** | Already connected in Phase 0 repo. Build command `npm run build`, publish dir `dist`. |
| Version Control | **Git + GitHub** | **Recommended** | Already in use. |

---

## 2. Application Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│                        UI Layer (React)                         │
│  Pages: Dashboard · Watchlist · Timeline · Explore · Stats ·    │
│         Settings                                                │
│  Shared: AppShell · ContentCard · DetailDrawer · FilterBar ·    │
│          FilterSheet · ConfirmDialog · CommandSearch · Toasts   │
└───────────────┬─────────────────────────────────┬───────────────┘
                │                                 │
┌───────────────▼──────────────┐  ┌───────────────▼───────────────┐
│   UI / Filter Store (Zustand)│  │  Catalog Module (Static TS)   │
│  • searchQuery               │  │  • 179+ immutable entries     │
│  • era / universe / types    │  │  • Zod-validated at build     │
│  • statusFilter / sortBy     │  │  • Era & Universe taxonomy    │
│  • viewMode / activeEntryId  │  │  • Pure selector/filter fns   │
└──────────────────────────────┘  └───────────────────────────────┘
                │
┌───────────────▼─────────────────────────────────────────────────┐
│              Persistence Layer (Dexie / IndexedDB)              │
│  • progress table   (key: entryId)                              │
│  • queue table      (manual watch-later pins)                   │
│  • preferences tbl  (theme, viewMode, celebration, flags)       │
│  • meta table       (schemaVersion, migrationReport, backups)   │
│  • Automatic one-time migration from legacy localStorage        │
│  • Fallback in-memory adapter if IndexedDB is unavailable       │
└─────────────────────────────────────────────────────────────────┘
```

### Key Architectural Principles
1. **Strict separation of catalog vs. user state:** Static Marvel entries live in immutable TypeScript/JSON modules; user progress lives solely in IndexedDB keyed by stable `entryId` — never mixed together.
2. **Derived selectors, zero duplicated state:** Filtered lists, era groupings, progress counts, and chart datasets are computed via pure memoized selector functions reading from `catalog` + `progressMap` + `filterState`.
3. **Single source of truth for filters:** Desktop inline controls, mobile filter drawer, Explore quick-links, and Dashboard era links all read/write the exact same Zustand filter store (with URL query param sync on `/watchlist`).
4. **Offline-first static bundle:** Zero runtime CDN requests for JS, CSS, or fonts.

---

## 3. Proposed Folder Structure

```text
MCU/
├── public/
│   ├── _redirects                 # Netlify SPA fallback: /* /index.html 200
│   ├── favicon.svg
│   └── posters/                   # Optional future compressed WebP posters
├── src/
│   ├── app/
│   │   ├── App.tsx                # Providers, ErrorBoundary, migration gate
│   │   ├── router.tsx             # Route definitions for all 6 pages
│   │   └── main.tsx               # Entry point, Inter font import
│   ├── data/
│   │   ├── catalog.ts             # Exported validated catalog + lookup Maps
│   │   ├── entries/               # Split cleanly by era for maintainability
│   │   │   ├── ancient-wwii.ts
│   │   │   ├── foundations-1990s.ts
│   │   │   ├── pre-mcu-legacy.ts
│   │   │   ├── mcu-phases-1-3.ts
│   │   │   └── multiverse-saga.ts
│   │   ├── eras.ts                # Canonical era definitions & sort order
│   │   ├── universes.ts           # Universe metadata & display groups
│   │   └── schemas.ts             # Zod schemas for entries, progress, backups
│   ├── db/
│   │   ├── database.ts            # Dexie DB definition & versions
│   │   ├── repositories.ts        # CRUD helpers (progress, queue, prefs)
│   │   ├── migration.ts           # Legacy localStorage -> IndexedDB migrator
│   │   └── backup.ts              # JSON export, Zod validate, merge/replace
│   ├── store/
│   │   ├── useFilterStore.ts      # Search, filters, sort, viewMode
│   │   └── useUiStore.ts          # Active detail drawer, filter sheet, dialogs
│   ├── domain/
│   │   ├── normalize.ts           # Slugifier, apostrophe/dash search folding
│   │   ├── selectors.ts           # Pure filter, sort, group-by-era, stats fns
│   │   └── releaseStatus.ts       # Date-aware released vs upcoming helper
│   ├── components/
│   │   ├── layout/                # AppShell, Sidebar, TopBar, BottomNav, MoreSheet
│   │   ├── cards/                 # ContentCard, ListRow, CompactCard, DetailedCard
│   │   ├── filters/               # FilterBar, FilterSheet, ActiveFilterChips, SortMenu
│   │   ├── drawers/               # DetailDrawer, CommandSearch
│   │   ├── feedback/              # ConfirmDialog, EmptyState, MigrationBanner, ErrorFallback
│   │   └── ui/                    # Selective shadcn/ui primitives
│   ├── features/
│   │   ├── dashboard/             # DashboardPage + widgets
│   │   ├── watchlist/             # WatchlistPage + bulk action menu
│   │   ├── timeline/              # TimelinePage + EraGroup
│   │   ├── explore/               # ExplorePage + category cards
│   │   ├── statistics/            # StatisticsPage + Recharts components
│   │   └── settings/              # SettingsPage + Backup/Import controls
│   ├── styles/
│   │   └── tokens.css             # Design tokens (light/dark CSS variables) + Tailwind
│   └── types/
│       └── index.ts               # Shared TypeScript interfaces
├── tests/
│   ├── unit/                      # Vitest: normalize, selectors, migration, backup
│   └── e2e/                       # Playwright: core flows & responsive layout checks
├── index.html                     # Minimal Vite HTML entry
├── package.json
├── tsconfig.json
├── vite.config.ts
└── tailwind.config.ts
```

*(Note: Keep Phase 0 files safely on a git branch or archive tag `legacy-vanilla-v1` during migration before replacing `index.html` at the repo root.)*

---

## 4. Data Model & TypeScript Interfaces

```ts
export type MediaFormat =
  | "Film"
  | "TV Series"
  | "Animated Series"
  | "Animated Film"
  | "Animated Short"
  | "Short"
  | "Special"
  | "Digital"
  | "Comic";

export type EraId =
  | "ancient"
  | "wwii"
  | "foundations"
  | "1990s"
  | "pre-mcu-legacy"
  | "mcu-phase-one"
  | "mcu-phase-two"
  | "mcu-phase-three"
  | "multiverse-saga";

export type ReleaseStatus =
  | "released"
  | "confirmed_upcoming"
  | "announced_tbd"
  | "speculative";

export type WatchStatus = "not_started" | "in_progress" | "completed";

/** Immutable static catalog entry — NEVER contains user progress. */
export interface CatalogEntry {
  /** Stable immutable slug, e.g. "film-avengers-doomsday". Never changes on title edit. */
  id: string;
  /** Former exact title(s) if renamed later, for backwards-compatible import mapping. */
  legacyTitles?: string[];
  title: string;
  type: MediaFormat;
  eraId: EraId;
  eraLabel: string;            // Matches existing era label (e.g. "Multiverse Saga")
  phase?: string;              // Optional future metadata (do not fabricate)
  saga?: string;               // Optional future metadata
  universe: string;            // Exact existing label (e.g. "Earth-616")
  yearLabel: string;           // Existing in-universe `year` string (e.g. "Spring 2024")
  startYear: number;           // Existing numeric `startYear` (-1260 to 2029)
  chronologyOrder: number;     // Monotonic integer (10, 20, 30...) preserving exact order
  releaseYear?: number | null; // Real-world release year ONLY when verified
  releaseDate?: string | null; // ISO YYYY-MM-DD ONLY when verified
  releaseStatus?: ReleaseStatus; // Optional until verified per-entry (defaults to "released" when unset for existing historical entries; never guessed for unverified future entries)
  totalEpisodes?: number | null; // Optional unit count for episodic tracking
  runtimeMinutes?: number | null;
  posterUrl?: string | null;   // Optional relative path e.g. "/posters/..."
  tags?: string[];             // Optional curated tags (e.g. ["post-credits", "prelude"])
  timelineNote?: string;       // Optional note explaining placement (e.g. prologue split)
}

/** User-owned progress record stored in IndexedDB (`progress` table). */
export interface UserProgressBase {
  entryId: string;
  updatedAt: string;             // ISO timestamp
  episodesCompleted?: number | null; // Used only when totalEpisodes is defined
  unitProgressNote?: string | null;  // Free-text fallback e.g. "Stopped at S1E5"
  rating?: number | null;        // Optional personal rating (1..5)
  isFavorite?: boolean;          // Optional favorite toggle
  notes?: string | null;         // Personal notes
}

export type UserProgress =
  | (UserProgressBase & { status: "not_started"; completedAt: null })
  | (UserProgressBase & { status: "in_progress"; completedAt: null })
  | (UserProgressBase & { status: "completed"; completedAt: string | null });

/** Manual priority queue / pinned item stored in IndexedDB (`queue` table). */
export interface QueueItem {
  entryId: string;
  addedAt: string;
  position: number;
}

export interface UserPreferences {
  id: "singleton";
  theme: "light" | "dark" | "system";
  defaultViewMode: "list" | "compact" | "detailed";
  showRankLabels: boolean;
  celebrationEffects: boolean;   // Default false
  showSpeculativeEntries: boolean; // Default false
}

export interface BackupPayload {
  schemaVersion: 2;
  exportedAt: string;
  appName: "marvel-multiverse-tracker";
  entryCountSnapshot: number;
  progress: UserProgress[];
  queue: QueueItem[];
  preferences: Omit<UserPreferences, "id">;
  unmappedLegacyKeys?: string[];
}
```

### Representative Migrated JSON Entry (Zero Fabricated Metadata)
```json
{
  "id": "film-avengers-doomsday",
  "title": "Avengers: Doomsday",
  "type": "Film",
  "eraId": "multiverse-saga",
  "eraLabel": "Multiverse Saga",
  "universe": "Earth-616",
  "yearLabel": "2028",
  "startYear": 2028,
  "chronologyOrder": 1770,
  "releaseYear": null,
  "releaseDate": null,
  "totalEpisodes": null,
  "runtimeMinutes": null,
  "posterUrl": null
}
```
Notice:
- Existing `year` is honestly mapped to **`yearLabel`** (in-universe year), NOT mislabeled as `releaseYear`.
- `releaseYear`, `releaseDate`, `posterUrl`, `totalEpisodes`, and `runtimeMinutes` remain `null` until populated from verified sources.
- `Avengers: Doomsday` uses the exact same schema as every other entry.

---

## 5. Persistence Architecture (Dexie / IndexedDB)

```ts
// src/db/database.ts (conceptual blueprint)
import Dexie, { type Table } from "dexie";

export class MarvelTrackerDB extends Dexie {
  progress!: Table<UserProgress, string>;
  queue!: Table<QueueItem, string>;
  preferences!: Table<UserPreferences, string>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super("marvel-multiverse-tracker");
    this.version(1).stores({
      progress: "entryId, status, completedAt, updatedAt, isFavorite",
      queue: "entryId, position",
      preferences: "id",
      meta: "key",
    });
  }
}
```

- **Why `entryId` primary key?** Guarantees one progress record per canonical title, zero orphaned duplicate records, instant O(1) lookup.
- **Bulk updates:** Wrapped inside `db.transaction("rw", db.progress, ...)` so Mark All / Reset / Import are **atomic** — either everything commits or nothing changes.
- **Undo stack:** Store previous affected `UserProgress | undefined` snapshot in memory for the active toast duration so **Undo** restores exact prior `status`, `completedAt`, and `notes`.
- **Degraded fallback:** If `indexedDB` fails to open (private/restricted browser context), catch the error cleanly, fall back to an in-memory `Map` + read-only warning banner with a JSON export button.

---

## 6. Chronology & Era-Grouping Logic (Fixes Phase 0 Bug)

In Phase 0, sorting strictly by `startYear` caused **11** ascending and **17** descending fragmented era dividers, with wrong per-banner counts.

**New rule in `domain/selectors.ts`:**
- **Timeline View:** Group filtered entries into their canonical `eraId` buckets ordered by `eras.ts` (`order: 0..8` ascending, `8..0` descending). Sort entries inside each bucket by `chronologyOrder` (asc/desc). Display the **exact filtered count** (`filteredInEra.length`) and **accurate completed ratio** (`completedInEra / totalInEra`) inside each banner.
- **Watchlist View:** Flat sorted list by user's chosen `sortBy` (`chronologyOrder`, `title`, `status`, or `releaseDate`). No fragmented headers.

---

## 7. Data Validation Strategy (Zod)

1. **Catalog integrity test (CI / `npm test`):** Parses all 179+ entries against `CatalogEntrySchema`, asserts:
   - Zero duplicate `id` values.
   - Zero duplicate `chronologyOrder` values.
   - Every `eraId` exists in `eras.ts`.
   - Every `type` belongs to `MediaFormat`.
   - `startYear` is a finite number.
2. **Import validation (`backup.ts`):** Parses uploaded JSON with `BackupPayloadSchema`, rejects invalid/wrong-type payloads with human-readable field errors before touching IndexedDB.
3. **Legacy migration guard (`migration.ts`):** Wraps `JSON.parse(localStorage.getItem("watchedItems"))` in `try/catch` and validates `Record<string, boolean>` shape with Zod.

---

## 8. Routing Strategy

- **Library:** `react-router-dom` with `BrowserRouter` + Netlify `public/_redirects` (`/* /index.html 200`).
- **Routes:** `/`, `/watchlist`, `/timeline`, `/explore`, `/statistics`, `/settings`, plus wildcard `*` redirecting to `/`.
- **URL Search Params on `/watchlist`:** Sync `q`, `era`, `universe`, `type` (comma-separated), `status`, `sort`, and `view` so Explore/Dashboard links and bookmarks open the exact filtered state cleanly.

---

## 9. Error Handling & Edge Cases

- Root `ErrorBoundary` catching unexpected render exceptions with reload + emergency backup export button.
- Explicit handling for corrupted `localStorage`, blocked `IndexedDB`, invalid import JSON, empty filtered results, and missing poster images (`onError` swaps cleanly to neutral icon placeholder).
- All user-entered strings (`notes`, `unitProgressNote`, search queries) rendered via React JSX escaping — zero `dangerouslySetInnerHTML`.

---

## 10. Performance Considerations

- **Bundle hygiene:** Tree-shaken Tailwind CSS, Lucide icons, local `@fontsource/inter`, lazy-loaded Recharts route (`React.lazy(() => import("./features/statistics/StatisticsPage"))`) so initial load stays tiny.
- **Render efficiency:** `React.memo` on `ListRow` / `ContentCard`; subscribe components narrowly to Zustand slices and Dexie maps so checking one entry doesn't recompute unrelated pages.
- **Images:** `loading="lazy"`, `decoding="async"`, explicit `aspect-[2/3]` container to prevent layout shift (`CLS = 0`).
- **Asset cleanup:** Do not bundle the unused 11.54 MB `images/my_banner.jpg`, `Temporal_Loom.webp`, `coding.jpg`, or `hud.avif` inside `public/` or `dist/`.
- **Growth readiness:** Pure selector pipeline stays `< 5 ms` up to ~2,000 entries; swap list container to `@tanstack/react-virtual` if catalog exceeds ~500 entries.

---

## 11. Implementation Alignment Notes (Phases 2–7)

The Phase 1 architecture above has been realized across Phases 2–5 and hardened in Phase 7 with the following updates:

1. **Release Metadata Extension & Nullable Chronology (`src/types/catalog.ts`, `src/data/schemas.ts`, Phases 4.5–5):**
   - `CatalogEntry` extends `ReleaseDateMetadata`, carrying `externalCatalogId`, precision-typed `releaseDate` (`YYYY-MM-DD | YYYY-MM | YYYY | null`), `releaseDateType` (`"exact" | "month" | "year" | "unknown"`), derived `releaseYear`, `releaseRegion`, `releaseType` (`ReleaseMediumType`), `releaseDateSource`, `secondarySource`, `sourceUrl` (`null` when only descriptive attribution exists), `verificationStatus` (`ReleaseVerificationStatus`), and `researchNotes`.
   - `chronologyOrder` (`number | null`) supports future unclassified entries without fabricating placement; `Logan` (`film-logan`) sits at `chronologyOrder: 1505` directly between `#150 Kraven the Hunter` (`1500`) and `#152 Deadpool & Wolverine` (`1510`) while preserving its `id` and `startYear: 2029`.
   - `CatalogEntrySchema` and `SuppliedReleaseRecordSchema` (`src/domain/enrichment.ts`) enforce calendar date validity (`isValidIsoCalendarDate`, `isValidIsoMonthDate`) and year-consistency via `.superRefine()`.
2. **Unified Discovery Store, Global Quick Search & Pure Selectors (`src/store/`, `src/domain/`, `src/components/drawers/CommandSearch.tsx`):**
   - `useFilterStore` holds shared search, filter, sort, and timeline mode state across `WatchlistPage`, `TimelinePage`, `FilterSheet`, and `ActiveFilterChips` (`search`, `status`, `eraId`, `universe`, `selectedTypes`, `decade`, `favoritesOnly`, `releaseStatus`, `releaseYearFilter`, `releaseMedium`, `chronologyStatus`, `phase`, `saga`, `sortBy`, `viewMode`, `timelineMode`, `timelineAscending`).
   - `useUiStore` coordinates `detailEntryId`, `filterDrawerOpen`, and `commandSearchOpen` (`Ctrl/Cmd+K` and `TopBar` trigger).
   - Pure selectors (`normalizeSearchText`, `filterCatalogEntries`, `sortCatalogEntries`, `groupEntriesByEra`, `getUnclassifiedChronologyEntries`, `groupEntriesByReleaseYear`, `getChronologicalPositionMap`, `calculateDashboardStats`, `getEffectiveReleaseStatus`) maintain strict separation between story chronology and release order.
3. **Persistence, Versioning, Viewing History & Backup (`src/db/`, `vite.config.ts`, Phase 7):**
   - `CURRENT_DB_VERSION` upgraded safely from `1` → `2`, adding `customEntries` (`CustomCatalogEntry`) and append-only `viewingEvents` (`ViewingEvent`) alongside sequential upgrade checks and non-destructive orphan diagnostics in `src/db/schemaMigrations.ts` (`verifyAndRecordDatabaseIntegrity`, `reconcileOrphanedProgressRecord`).
   - All repository writes validate Zod schemas inside atomic transactions and validate entry references across both `CATALOG_BY_ID` and `customEntries`. UI callers gate confirmation toasts strictly on verified write success while surfacing `showErrorToast` / Alert banners on failure.
   - Versioned backup pipeline (`src/db/backup.ts`, `schemaVersion: 3`) exports `catalogReference`, `customEntries`, `viewingEvents`, `progress`, `queue`, `preferences`, and canonical FNV-1a `integrity.digest`; imports accept both `v2` and `v3` backups, reject oversized/duplicate/poisoned payloads, provide dry-run previews (`previewBackupRestore`), and perform field-preserving conflict merges.
   - `vite.config.ts` uses function-based `manualChunks` splitting `catalog-data`, `vendor-react`, `vendor-data`, and `vendor-radix`.
4. **Route Status:** `/`, `/watchlist`, `/timeline`, and `/explore` are live (`DashboardPage`, `WatchlistPage`, `TimelinePage`, `ExplorePage`); `/statistics` (Phase 6) and `/settings` UI remain on `FoundationStubPage`.
