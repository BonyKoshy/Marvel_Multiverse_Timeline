# Phases 8–12 Baseline Repository Audit — Marvel Multiverse Viewing Tracker

**Audit Date:** December 20, 2026  
**Audited Codebase State:** Post-Phase 7 (Dexie `v2`, Zod schemas, Backup `v3`, enriched `179`-entry catalog with *Logan* at `#151`)

---

## 1. Honest Inventory of Existing vs. Incomplete Functionality

| Planned Phase | Actual Repository Status | Evidence & Notes |
| --- | --- | --- |
| **Phases 0–5 & 7** | **Implemented & Verified** | Design tokens, React/Vite shell, Dashboard (`/`), Watchlist (`/watchlist`), Dual-mode Timeline (`/timeline`), Explore (`/explore`), Global `CommandSearch`, `DetailDrawer`, 179 enriched entries, Dexie v2 + Backup v3 (`42/42` Vitest tests green). |
| **Phase 6 (`StatisticsPage`)** | **Incomplete (Stubbed)** | No `PHASE_6_IMPLEMENTATION_REPORT.md` or `recharts` dependency exists; `/statistics` renders `FoundationStubPage` with stale `"reserved for Phase 5"` copy. Basic metrics run on Dashboard via `calculateDashboardStats`. |
| **Settings & Custom Entry UI (`/settings`)** | **Incomplete (Stubbed)** | `/settings` renders `FoundationStubPage`. All persistence APIs (`createCustomEntry`, `updateCustomEntry`, `deleteCustomEntry`, `exportBackupPayload`, `previewBackupRestore`, `restoreBackupPayload`, `updateUserPreferences`, `reconcileOrphanedProgressRecord`) are implemented and tested at the Dexie/provider layer without a Settings UI screen. |

> **Scope Rule:** Phases 8–12 harden, test, audit, optimize, and polish all implemented application code without fabricating unbuilt Phase 6 analytics charts or inventing new `/settings` feature pages outside Phase 8–12 boundaries. Incomplete routes are tracked transparently across each phase report.

---

## 2. Discovered Baseline Issues Across Phases 8–12

### A. Phase 8 — Mobile Optimization & Accessibility Gaps
1. **WCAG 2.2 AA Contrast Failures on Subtle Surfaces (`src/styles/tokens.css`):**
   - Light `--text-muted` (`#64748b`) on `--bg-surface-subtle` (`#f1f5f9`) measures **`4.34:1`** (`< 4.5:1`).
   - Dark `--text-muted` (`#7b8494`) on `--bg-surface-subtle` (`#191d26`) measures **`4.47:1`** (`< 4.5:1`).
   - Raising Light `--text-muted` to `#525e70` (`6.00:1`) and Dark `--text-secondary` / `--text-muted` to `#cbd5e1` / `#94a3b8` (`6.58:1+`) resolves both while strengthening text hierarchy.
2. **Mobile Touch Target Sizing (`< 44 × 44px` on `< 768px`):**
   - `ContentCard` favorite/detail buttons (`h-9 w-9` / `h-8 w-8`), `TopBar` theme/search buttons (`h-9 w-9` / `h-8 w-8`), `DetailDrawer` star rating buttons (`h-9 w-9`), `FilterChip` pills (`h-8 md:h-7` + `h-5 w-5` remove trigger), and `SearchInput` clear button (`h-7 w-7`) fall below `44 × 44px` touch ergonomics on mobile.
3. **Screen Reader & Landmark Semantics:**
   - `TimelinePage` nests `<h2>` + span + `<ProgressBar>` inside giant clickable `<button>` headers, exposing verbose accessible names and blocking standard heading navigation.
   - `ContentCard` numeric rating (`★ 5`) lacks an explicit screen-reader `aria-label` (`Rated 5 out of 5 stars`).
   - `DetailDrawer` Watch Date `<input type="date">` uses `focus:outline-none` cleanly paired with focus-border, while missing `:focus-visible` ring consistency.
   - Small `320 × 568` viewport layout needs live sweep & overflow check across all routes and modals/drawers.

### B. Phase 9 — Functional Defects Identified During Code Review
1. **Dashboard `"8 announced releases tracked"` Filter Mismatch (Medium):**
   - `DashboardPage.tsx` line 463 navigates to `{ releaseStatus: "confirmed_upcoming" }`, which shows only `5` dated exact/month upcoming items and excludes the `3` `announced_tbd` (`"year"` precision) titles counted in `stats.upcomingEntries` (`8`). Supporting composite `"upcoming"` filter (or filtering `2026–2027` upcoming entries cleanly) aligns count (`8`) and destination (`8`).
2. **`DetailDrawer` Chronological Slot Mismatch (`DetailDrawer.tsx:486`, Low–Medium):**
   - Uses `currentIndex + 1` of `catalog.length` instead of `chronologyPosition` of `classifiedCount`, mislabeling unclassified entries (`chronologyOrder === null`) as numbered canonical chronology slots.
3. **Dashboard `calculateDashboardStats` Speculative Visibility Alignment (Low):**
   - `calculateDashboardStats` iterates raw `catalog` without applying `showSpeculativeEntries` filtering, meaning `totalCount` on Dashboard would include speculative entries even when Watchlist hides them if speculative items are added.

### C. Phase 10 — Security & Data Integrity Baseline
1. **Dependencies (`npm audit --json`):** `0` known vulnerabilities across `408` total packages (`58` prod, `351` dev).
2. **`dangerouslySetInnerHTML` & Unsafe HTML:** No `dangerouslySetInnerHTML`, `innerHTML`, or `eval()` in `src/` (confirmed clean in Phase 1–7 app; legacy `js/main.js` stays unbundled).
3. **`DetailDrawer` External URL Safety Check:** Verify `sourceUrl` rendering validates strict `https:`/`http:` URL protocol before ever rendering clickable anchors if populated in future releases.
4. **Unused Root Media & Legacy Scripts:** `images/my_banner.jpg` (`11,269.9 KB`), `images/Temporal_Loom.webp` (`306.1 KB`), `images/coding.jpg` (`169.1 KB`), `images/hud.avif` (`98.7 KB`), `css/style.css`, `js/main.js`, and `legacy/` stay outside Vite's `dist/` build, though keeping root bundle hygiene verified is essential.

### D. Phase 11 — Performance Bottlenecks Found
1. **Defeated `React.memo(ContentCard)` on Watchlist & Timeline (High Impact):**
   - Both `WatchlistPage.tsx` (`lines 323–325, 345–347`) and `TimelinePage.tsx` (`lines 261–263`) pass inline arrow functions (`onToggleWatch={(e, next) => ...}`, `onToggleFavorite={(e) => ...}`) to up to **179 `ContentCard`** instances, forcing every card in the list to re-render whenever a single entry is checked or favorited! Passing memoized `(entry, next)` / `(entry)` `useCallback` handlers fixes unnecessary 179-card re-renders immediately.
2. **Eager Route Bundling (`src/app/router.tsx`):**
   - `DashboardPage`, `WatchlistPage`, `TimelinePage`, `ExplorePage`, `FoundationStubPage`, `CommandSearch`, and `DetailDrawer` are statically imported into the main entry chunk (`250.67 kB`). Lazy-loading secondary routes/modals trims initial critical-path JS parse cost.
3. **Typography Subset Asset Count:** `@fontsource/inter` emits 56 `.woff`/`.woff2` files into `dist/assets/` (modern browsers request only `latin` `.woff2`; verify lazy/cache efficiency).

### E. Phase 12 — UI/UX Consistency Findings
1. **Stale Phase Notes in `FoundationStubPage` (`router.tsx`):** Both `/statistics` and `/settings` still reference `"reserved for Phase 5"` instead of reflecting upcoming `/statistics` & `/settings` phases accurately.
2. **Dashboard Wrapping Glitch:** `"8 announced releases tracked (2026–2027) →"` wraps the arrow glyph onto an orphan line at `1280px`.
3. **Consistent Focus & Reduced-Motion Rules:** Ensure Star buttons, View Switcher buttons, Checkboxes, and Inputs follow identical `focus-visible` outline behavior and clean `transition-colors` timing.

---

## 3. Sequential Execution Plan

1. **Phase 8:** Fix AA contrast tokens, `>= 44px` mobile touch targets, Timeline heading/landmark semantics, card screen-reader rating labels, verify 7 viewports (`320px` through `1920px`) + keyboard nav -> `PHASE_8_IMPLEMENTATION_REPORT.md`.
2. **Phase 9:** Fix Dashboard upcoming preset mismatch (`8` vs `5`), `DetailDrawer` unclassified slot, `calculateDashboardStats` speculative awareness, execute full Vitest suite covering User Journeys A–E -> `PHASE_9_TEST_PLAN.md`, `PHASE_9_BUG_REGISTER.md`, `PHASE_9_IMPLEMENTATION_REPORT.md`.
3. **Phase 10:** Harden external URL safety, file/import bounds, storage hygiene, verify `npm audit` & data-integrity rules -> `PHASE_10_SECURITY_AUDIT.md`, `PHASE_10_DATA_INTEGRITY_REPORT.md`, `PHASE_10_IMPLEMENTATION_REPORT.md`.
4. **Phase 11:** Measure pre-optimization baseline (build sizes + selector/render timings), refactor stable `ContentCard` callbacks, add route-level code splitting cleanly, re-measure before/after -> `PHASE_11_PERFORMANCE_REPORT.md`.
5. **Phase 12:** Fix stub phase notes, arrow wrap polish, terminology & component audit, cross-phase regression QA across viewports + full CLI verification -> `PHASE_12_UI_UX_REVIEW.md`, `PHASE_12_IMPLEMENTATION_REPORT.md`, `PHASE_8_12_FINAL_VERIFICATION.md`.
