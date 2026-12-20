# Phase 13 Baseline Audit — Marvel Multiverse Viewing Tracker

**Audit Date:** December 20, 2026  
**Branch / Baseline Commit:** `main` @ `e21b4e0` (`feat: create Marvel Holo-Database UI with CSS, HTML, and JS`)  
**Remote:** `origin` → `https://github.com/BonyKoshy/Marvel_Multiverse_Timeline.git`

---

## 1. Repository & Phase Report Inventory

| Area | Available Evidence | Actual Codebase State |
| --- | --- | --- |
| Phase 0 (Cleanup & Audit) | `PROJECT_AUDIT.md` | Completed; obsolete Doomsday popups/timers removed; `legacy/` snapshot retained. |
| Phase 1 (Architecture & Specs) | `PRODUCT_SPECIFICATION.md`, `DESIGN_SYSTEM.md`, `UI_UX_SPECIFICATION.md`, `TECHNICAL_ARCHITECTURE.md`, `DATA_MIGRATION_PLAN.md`, `IMPLEMENTATION_ROADMAP.md` | Complete planning baseline. |
| Phase 2 (Design System & Shell) | `PHASE_2_IMPLEMENTATION_REPORT.md` | Completed; React 19 + TS + Vite + Tailwind + Radix + Inter tokens. |
| Phase 3 (Data Layer & Persistence) | `PHASE_3_IMPLEMENTATION_REPORT.md` | Completed; Dexie, Zod, migration, backup foundations. |
| Phase 4 (Watchlist & Discovery) | `PHASE_4_IMPLEMENTATION_REPORT.md` | Completed; Dashboard, Watchlist, ContentCard, DetailDrawer, Search/Filter/Sort. |
| Phase 4.5 (Catalog Enrichment) | `PHASE_4_5_VALIDATION_REPORT.md`, `PHASE_4_5_IMPLEMENTATION_REPORT.md`, `CATALOG_METADATA_AUDIT.md` | Completed; 179/179 US release dates integrated (`170` exact, `6` month, `3` year). |
| Phase 5 (Timeline, Search & Filters) | `PHASE_5_IMPLEMENTATION_REPORT.md` | Completed; Dual-mode Timeline, `CommandSearch`, unified `useFilterStore`, *Logan* moved to `#151` (`chronologyOrder: 1505`). |
| Phase 6 (Statistics & Analytics UI) | *No report* | **Not implemented** — `/statistics` renders `FoundationStubPage`. Core metrics live on Dashboard via `calculateDashboardStats`. |
| Phase 7 (Persistence & Migration v2) | `PHASE_7_PERSISTENCE_AUDIT.md`, `PHASE_7_DATABASE_ARCHITECTURE.md`, `PHASE_7_MIGRATION_GUIDE.md`, `PHASE_7_BACKUP_FORMAT.md`, `PHASE_7_IMPLEMENTATION_REPORT.md` | Completed; Dexie v2 (`customEntries`, append-only `viewingEvents`), `schemaMigrations.ts`, Backup v3 with `fnv1a` digest, gated UI write errors. |
| Phases 8–12 (Quality & Polish) | `PHASE_8_12_BASELINE_AUDIT.md` | Phase 8 code changes applied (`42/42` tests green); live 7-viewport QA interrupted by subagent quota `429`. Remaining Phase 9–12 defects/optimizations queued below. |

---

## 2. Pre-Release Findings to Fix Before Phase 14 Commit

1. **Dashboard Upcoming Count vs. Filter Mismatch (`DashboardPage.tsx`, `selectors.ts`):** Clicking `8 announced releases tracked (2026–2027)` filters only `confirmed_upcoming` (`5` items), excluding `3` `announced_tbd` entries. Fix with composite `"upcoming"` release filter option.
2. **`DetailDrawer` Chronological Slot Metadata (`DetailDrawer.tsx:486`):** Uses `currentIndex + 1` instead of `chronologyPosition` of `classifiedCount`. Fix to display `"Unclassified placement"` when `chronologyOrder === null`.
3. **Dashboard Speculative Entry Consistency (`selectors.ts:calculateDashboardStats`):** Filter out `speculative` entries when `showSpeculativeEntries === false`.
4. **External URL Protocol Check (`DetailDrawer.tsx`):** Add strict `http:`/`https:` guard before ever rendering clickable `sourceUrl` links.
5. **Defeated `React.memo(ContentCard)` (`WatchlistPage.tsx`, `TimelinePage.tsx`):** Replace inline arrow handlers with stable `useCallback` props.
6. **Eager Route Imports (`router.tsx`):** Lazy-load `/timeline`, `/explore`, and `FoundationStubPage` routes with `<Suspense>` and update stale `"reserved for Phase 5"` copy on `/statistics` and `/settings` stubs.
7. **`.gitignore` Hardening:** Exclude `.env`, `coverage/`, `*.log`, personal backup JSON exports, local DB files, and editor folders while keeping `.env.example` tracked.

---

## 3. Initial Security & Dependency Check Snapshot

- **`npm audit --omit=dev --json`:** `0` vulnerabilities across `408` total packages (`58` prod, `351` dev).
- **Source scan (`src/`):** `0` uses of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, `fetch(`, `XMLHttpRequest`, `console.log(`, or embedded secrets.
- **Environment config (`.env.example`):** Placeholder metadata only (`VITE_APP_NAME`, `VITE_CATALOG_EXPECTED_COUNT`). No secrets.
- **SPA Routing (`public/_redirects`):** `/* /index.html 200` configured for static Netlify deployment.

---

## 4. Documented Non-Blocking Limitations (Post-Fix)

- `/statistics` charts UI (Phase 6) and `/settings` backup/custom-entry UI remain on `FoundationStubPage` (repository/backup/custom-entry APIs are implemented and tested).
- Cross-browser verification is recorded on headless Chromium only (not Firefox/Safari/Edge).
- Legacy unused `images/` (`my_banner.jpg` ~`11.3 MB`) remain tracked at repo root from the initial commit (`e21b4e0`) and are NOT copied into Vite `dist/`.
- Client-side IndexedDB is unencrypted at rest.
