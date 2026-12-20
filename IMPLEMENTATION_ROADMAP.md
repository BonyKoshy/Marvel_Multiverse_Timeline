# Implementation Roadmap — Marvel Multiverse Viewing Tracker

**Phase:** 1 (Planning Only — Do Not Execute Yet)  
**Target:** Incremental, low-risk transition from Phase 0 vanilla app to the redesigned React + TypeScript + Vite + Dexie application.

---

## Overview Sequence

```text
Stage 1: Repo Backup & Project Scaffold
   ↓
Stage 2: Data Model, Catalog Conversion & Validation
   ↓
Stage 3: Design Tokens, App Shell & Responsive Navigation
   ↓
Stage 4: IndexedDB Persistence, Legacy Migration & Backup
   ↓
Stage 5: Core Views (Watchlist, Timeline, Detail Drawer, Cards)
   ↓
Stage 6: Dashboard, Explore & Statistics
   ↓
Stage 7: Settings, Accessibility, Polish & QA
   ↓
Stage 8: Deployment, Verification & Cleanup
```

---

## Stage 1 — Repo Backup & Project Scaffold
- **Objectives:** Lock in a safe rollback point and bootstrap Vite + React + TypeScript + Tailwind without losing Phase 0 files.
- **Tasks:**
  - Create git tag `legacy-vanilla-v1` and branch `backup/phase0-baseline`.
  - Initialize `package.json`, Vite, strict `tsconfig.json`, Tailwind CSS (build-time), ESLint, Prettier, Vitest.
  - Install core runtime deps: `react`, `react-dom`, `react-router-dom`, `lucide-react`, `zustand`, `dexie`, `dexie-react-hooks`, `recharts`, `zod`, `@fontsource/inter`, `sonner`, and Radix primitives via shadcn/ui.
  - Configure `public/_redirects` for Netlify SPA routing (`/* /index.html 200`).
- **Expected Outputs:** Running dev server (`npm run dev`), passing empty build (`npm run build`), clean rollback tag.
- **Testing & Completion Criteria:** `npm run build` succeeds with zero TypeScript errors; `legacy-vanilla-v1` tag exists and builds/serves unchanged.

---

## Stage 2 — Data Model, Catalog Conversion & Validation
- **Objectives:** Transform `data.js` into typed, validated, immutable catalog modules with stable IDs and zero fabricated metadata.
- **Dependencies:** Stage 1.
- **Tasks:**
  - Create `src/types/index.ts`, `src/data/schemas.ts`, `src/data/eras.ts`, `src/data/universes.ts`.
  - Create `src/domain/normalize.ts` (slug generator + apostrophe/dash search normalizer).
  - Run one-time conversion script (`scripts/convert-legacy-data.mjs`) generating `src/data/entries/*.ts` from `data.js`.
  - Create `src/data/catalog.ts` exporting `CATALOG`, `CATALOG_BY_ID`, and `CATALOG_BY_ERA`.
  - Write Vitest suite validating all 179 entries (unique IDs, unique `chronologyOrder`, exact parity with `data.js`, `Avengers: Doomsday` preserved as standard entry).
- **Expected Outputs:** Validated 179-entry typed dataset + passing unit tests.
- **Completion Criteria:** `npm test` confirms 179 entries, 0 ID collisions, 0 missing required fields, 0 fabricated release dates.

---

## Stage 3 — Design Tokens, App Shell & Responsive Navigation
- **Objectives:** Implement the calm, neutral light/dark design system and responsive navigation skeleton.
- **Dependencies:** Stage 1.
- **Tasks:**
  - Author `src/styles/tokens.css` with exact light/dark custom properties from `DESIGN_SYSTEM.md`, Inter font (`@fontsource/inter`), tabular numerals, focus rings, and reduced-motion rules.
  - Add selective shadcn/ui primitives (`Button`, `Dialog`, `Sheet`, `Tabs`, `Popover`, `Select`, `Checkbox`, `Tooltip`, `Sonner`).
  - Build `AppShell`, `Sidebar` (desktop 240px / tablet 64px rail), `TopBar`, `BottomNav` (mobile 5 tabs incl. `More` sheet), `ThemeProvider` (`Light` / `Dark` / `System`).
  - Wire React Router routes (`/`, `/watchlist`, `/timeline`, `/explore`, `/statistics`, `/settings`) with placeholder views.
- **Expected Outputs:** Navigable responsive shell in both light and dark modes.
- **Testing & Completion Criteria:** Clean visual rendering at `390×844`, `768×1024`, and `1280×800`; theme switching works with zero flash and proper contrast.

---

## Stage 4 — IndexedDB Persistence, Legacy Migration & Backup
- **Objectives:** Build the rock-solid local-first data layer before wiring rich UI views.
- **Dependencies:** Stage 2.
- **Tasks:**
  - Create `src/db/database.ts` (Dexie schema v1: `progress`, `queue`, `preferences`, `meta`).
  - Create `src/db/repositories.ts` (atomic CRUD, bulk mark/reset, queue management, fallback in-memory adapter for restricted browsers).
  - Create `src/db/migration.ts` (safe non-destructive migration from `localStorage.watchedItems` and `color-theme` with 3-pass matching + `unmappedLegacyKeys` capture + raw backup copy).
  - Create `src/db/backup.ts` (Zod-validated JSON export, preview, merge/replace import).
  - Write unit tests covering every migration and backup case in `DATA_MIGRATION_PLAN.md`.
- **Expected Outputs:** Tested persistence, migration, and backup engine.
- **Completion Criteria:** 100% of migration/backup unit tests pass (including corrupt JSON, curly apostrophes, unknown keys, and repeat-load idempotency).

---

## Stage 5 — Core Views: Watchlist, Timeline, Cards & Detail Drawer
- **Objectives:** Deliver the primary to-do-list experience with full Phase 0 parity and bug fixes.
- **Dependencies:** Stages 2, 3, 4.
- **Tasks:**
  - Build `src/store/useFilterStore.ts`, `src/store/useUiStore.ts`, and `src/domain/selectors.ts` (normalized search, era/universe/format/status filters, sorting, **non-splitting** era grouping).
  - Build reusable card components: `ContentCard`, `ListRow`, `CompactCard`, `DetailedCard`, `UpcomingBadge`, `FormatBadge`, `UniverseTag`, `StatusCheckbox`.
  - Build `FilterBar` (desktop inline), `FilterSheet` (opaque tablet/mobile drawer with focus trap), `ActiveFilterChips`, `SortMenu`, `ConfirmDialog`, and Undo toast integration.
  - Build `WatchlistPage` (status tabs, URL query sync, list/compact/detailed views, scoped bulk actions).
  - Build `TimelinePage` (9 clean collapsible era groups with accurate filtered counts & progress bars, quick-jump era nav, ascending/descending).
  - Build `DetailDrawer` (metadata grid, series `in_progress` + optional episode/unit note, personal notes auto-save, queue pin, prev/next chronological nav).
  - Build `CommandSearch` (`Cmd/Ctrl + K` and `/`).
- **Expected Outputs:** Complete core watchlist & timeline workflows.
- **Completion Criteria:** Checking off items persists across reload, Undo works, ascending/descending Timeline shows **9** era groups (no split duplicates), mobile drawer has 100% opaque surface & full filter/sort/reset parity.

---

## Stage 6 — Dashboard, Explore & Statistics
- **Objectives:** Build the remaining overview, discovery, and analytics sections.
- **Dependencies:** Stage 5.
- **Tasks:**
  - Build `DashboardPage` (KPI strip, Continue Watching, chronological Up Next, Recently Completed, verified Upcoming section, Era Progress strip).
  - Build `ExplorePage` (prominent search, Browse by Era/Format/Universe, quick preset collections navigating to pre-filtered `/watchlist`).
  - Build lazy-loaded `StatisticsPage` using Recharts (Completion by Era, Media Format Breakdown, Universe Distribution with `"Other"` rollup, In-Universe Chronological Decades, optional Milestone/Rank label, Recently Completed list).
- **Expected Outputs:** All 6 sections complete and dynamically driven by IndexedDB + catalog selectors.
- **Completion Criteria:** Charts resize smoothly in light & dark themes, numbers match Watchlist/Dashboard identically, Recharts bundle is code-split.

---

## Stage 7 — Settings, Accessibility, Polish & QA
- **Objectives:** Finalize backup UX, accessibility compliance, edge cases, and automated E2E coverage.
- **Dependencies:** Stage 6.
- **Tasks:**
  - Build `SettingsPage` (theme, default view, celebration toggle, rank label toggle, speculative entries toggle, JSON export/import UI with preview modal, legacy migration report, double-confirmed Reset Progress, Dataset & About info).
  - Add root `ErrorBoundary` + `MigrationBanner` + IndexedDB fallback warning banner.
  - Audit keyboard navigation, focus traps, ARIA attributes, screen-reader checkbox labels, contrast ratios, and `prefers-reduced-motion`.
  - Write Playwright E2E suite testing: legacy migration, check-off + Undo + reload, search/filters/sort/reset, Timeline 9-era integrity, Export/Import round-trip, theme switching, and mobile (`390×844`) & tablet (`768×1024`) layouts.
- **Expected Outputs:** Production-ready, accessible, tested application.
- **Completion Criteria:** Zero console errors, all unit + E2E tests green, zero broken contrast or mobile overflow issues.

---

## Stage 8 — Deployment, Verification & Asset Cleanup
- **Objectives:** Ship cleanly to Netlify and retire unused legacy assets.
- **Dependencies:** Stage 7.
- **Tasks:**
  - Run `npm run build` and verify bundle size (confirm Recharts lazy chunk, no bloated images in `dist/`).
  - Remove unused legacy `images/` files from main branch *only after* verifying `README.md` uses lightweight or removed banner assets (`my_banner.jpg` is 11.5 MB).
  - Update `README.md` to document the new architecture, commands, and backup features.
  - Deploy preview to Netlify, verify migration against a browser containing simulated Phase 0 `localStorage.watchedItems`, then promote to production.
- **Expected Outputs:** Live deployed app with verified rollback tag `legacy-vanilla-v1`.
- **Completion Criteria:** Production smoke test passes on desktop and mobile; existing user progress migrates cleanly.

---

## Unresolved Decisions to Confirm Before Stage 1

1. **Accent Color:** Primary proposal is **Restrained Crimson** (`#C81E1E` / `#E03131`). Alternatives: **Slate/Indigo** (`#4F46E5` / `#6366F1`) or **Restrained Emerald** (`#059669` / `#10B981`).
2. **Legacy Rank Labels:** Keep S.H.I.E.L.D. rank tiers (e.g., *Recruited Asset*, *The Watcher*) visible by default in Statistics, or off by default (toggleable in Settings)?
3. **Poster Assets:** Ship clean typography/icon-only cards initially (`posterUrl: null`), or plan to source/compress local WebP posters in a follow-up phase?
4. **Episode-Level Tracking Scope:** Is manual `In Progress` + free-text marker (`"Stopped at S1E5"`) sufficient for v1 of the redesign, or should curated verified episode counts be added for the 60 TV/Animated/Digital series entries (47 TV Series + 8 Animated Series + 5 Digital)?
5. **Real-World Release Metadata:** Keep `releaseYear` / `releaseDate` / `releaseStatus` unpopulated (`null`) until verified from a canonical source (recommended), or supply a verified dataset file before Stage 2?
6. **Legacy Unused Images (`images/`):** Delete `coding.jpg`, `hud.avif`, `Temporal_Loom.webp`, and compress/remove the 11.5 MB `my_banner.jpg` in Stage 8?
