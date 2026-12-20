# Product Specification — Marvel Multiverse Viewing Tracker

**Phase:** 1 (Planning & Architecture — No Implementation)  
**Baseline:** Cleaned 179-entry vanilla JS application (post-Phase 0)  
**Last Verified Against Source:** `index.html`, `js/main.js`, `css/style.css`, `data.js`, `PROJECT_AUDIT.md`

---

## 1. Product Vision

> **"A personal Marvel viewing management system that makes chronological content discovery, watchlist organization, and viewing progress tracking simple and enjoyable."**

The redesigned application replaces the previous sci-fi "Holo-Database / HUD" presentation with a **calm, structured, productivity-first personal media tracker**. It borrows interaction clarity from modern task managers (instant check-off, clear queues, undo toasts, zero visual clutter) while staying purpose-built for Marvel's multi-universe, multi-format canon.

It is explicitly **not**:
- A promotional site for any specific film or event (*Avengers: Doomsday* is a standard entry with zero special treatment).
- A streaming platform.
- A gaming HUD or neon dashboard.
- A generic to-do app with arbitrary user tasks.

---

## 2. Target User Experience

| Principle | What It Means in Practice |
| --- | --- |
| **Immediate actionability** | Opening the app surfaces what to watch next and lets the user check off an entry in a single click/tap. |
| **Content over chrome** | Titles, formats, universes, timeline placement, and completion states take center stage; decorative effects stay minimal. |
| **Zero data loss** | Existing `localStorage` progress (`watchedItems`, `color-theme`) migrates seamlessly without silently dropping records. |
| **Honest metadata** | Missing metadata (e.g., unconfirmed release dates, posters, episode counts) is clearly omitted or shown as unavailable — never fabricated. |
| **Local-first simplicity** | Works fully in the browser with no account, no login, and no backend dependency. Backup/restore happens via JSON export/import. |
| **Desktop & mobile parity** | Every core workflow (search, filter, sort, progress tracking, bulk actions, backup) works cleanly on desktop, tablet, and mobile. |

---

## 3. Core Requirements & Existing Feature Parity

Every capability present in the Phase 0 baseline must be preserved or improved:

| Baseline Feature | Redesign Status | How It Evolves |
| --- | --- | --- |
| 179 canonical entries (incl. *Avengers: Doomsday*) | **Preserved** | Migrated to stable slug IDs with intact baseline metadata. |
| Individual watched checkbox + dimming/strikethrough | **Preserved & Improved** | 1-click completion toggle, accessible label, subtle visual feedback, toast with **Undo** action (replaces disruptive `confetti` default; optional subtle celebration toggle in Settings). |
| `watchedItems` persistence | **Preserved & Upgraded** | Migrated to versioned IndexedDB (Dexie) with automatic one-time migration from `localStorage`. |
| Overall completion count & percentage | **Preserved** | Shown on Dashboard, Watchlist header, and Statistics; computed against valid catalog IDs only (fixes stale-key inflation). |
| Clearance Rank progression | **Reframed (Optional)** | Preserved as a subtle, restrained progress tier label on Statistics (e.g., optional S.H.I.E.L.D. rank flair toggle, off or understated by default). |
| Mark All Watched / Reset Watched | **Preserved & Improved** | Scoped bulk actions (mark/reset *current filtered view* or *entire catalog*), accessible on both desktop and mobile, guarded by in-app confirmation dialog (replaces native `window.confirm`). |
| Search across `title`, `year`, `universe`, `era` | **Preserved & Improved** | Also searches `type` and tags; normalizes curly vs. straight apostrophes (`’` / `'`) and diacritics; clear button on all breakpoints. |
| Era / Saga filter | **Preserved** | Supports canonical 9 eras now; extensible to `phase` and `saga` once verified metadata is populated. |
| Universe filter | **Preserved** | Filter across all 23 existing universe identifiers, grouped logically in the UI (e.g., Sacred Timeline / Alternate Earths / Multiverse & Non-Earth). |
| Media-format multi-select | **Preserved** | All 9 formats (`Film`, `TV Series`, `Comic`, `Short`, `Animated Series`, `Digital`, `Special`, `Animated Film`, `Animated Short`). |
| Unwatched-only toggle | **Preserved & Expanded** | Replaced by explicit status tabs/filters: `All`, `Unwatched`, `In Progress`, `Completed`. |
| Chronological ascending / descending sort | **Preserved & Expanded** | Adds alphabetical (`A–Z` / `Z–A`), completion status, and release date (only once verified `releaseDate` / `releaseYear` metadata exists). |
| Reset Filters | **Preserved** | Available on desktop, tablet, mobile drawer, and empty state. |
| Era-grouped timeline | **Preserved & Fixed** | Groups by canonical era **before** sorting entries within each era, eliminating the Phase 0 bug of split duplicate era banners (`11` asc / `17` desc → `9` clean eras). |
| Analytics charts (decade & media format) | **Preserved & Expanded** | Dedicated Statistics view powered by Recharts with completed vs. remaining, format breakdown, universe distribution, era progress, and decade distribution. |
| Dark / light theme + persistence | **Preserved & Expanded** | Adds explicit `System` option alongside `Light` and `Dark`. |
| Responsive mobile filter drawer | **Preserved & Fixed** | Solid opaque surface (fixes text bleed-through), focus trap, `role="dialog"`, full filter/sort/reset parity. |

---

## 4. Functional Requirements

### FR-1: Watch Progress & Status Model
- **FR-1.1:** Every catalog entry supports `not_started` and `completed`.
- **FR-1.2:** Multi-part / episodic entries (`TV Series`, `Animated Series`, `Digital`) optionally support `in_progress` when episode/unit tracking metadata exists (or user manually sets `in_progress`). Single-unit entries (`Film`, `Animated Film`, `Short`, `Animated Short`, `Special`, `Comic`) use the binary `not_started` ↔ `completed` toggle so they stay effortless.
- **FR-1.3:** Every completion mutation records an ISO timestamp `completedAt` (migrated legacy entries use `completedAt: null` because original completion timestamps do not exist).
- **FR-1.4:** Checking/unchecking displays a non-blocking toast notification with a 5-second **Undo** action.
- **FR-1.5:** Bulk operations (Mark Filtered Completed, Reset Filtered, Mark All Completed, Reset All Progress) require confirmation via an accessible in-app dialog specifying the exact affected count.

### FR-2: Queue & "Continue Watching"
- **FR-2.1:** Users can derive an automatic **Up Next** queue consisting of the next chronological unwatched entries (default: first 5 `not_started` entries in canonical order).
- **FR-2.2:** Users can optionally pin/bookmark entries to a manual **Watch Later / Up Next** priority queue without mutating their chronological position.
- **FR-2.3:** Entries marked `in_progress` appear in **Continue Watching** on the Dashboard and in the `In Progress` tab of Watchlist.

### FR-3: Discovery, Search, Filtering & Sorting
- **FR-3.1:** Global search matches `title`, `yearLabel`, `universe`, `era`, `type`, and optional `tags` using normalized lowercase comparison (straight/curly apostrophe folding, en-dash/hyphen folding).
- **FR-3.2:** Filter state uses a single Zustand store shared across Watchlist, Timeline, Explore, and Mobile Drawer (zero duplicate DOM state syncing).
- **FR-3.3:** Active filters display removable filter chips and an active-filter count badge.
- **FR-3.4:** Sorting supports:
  - Chronological (`Past → Future`, `Future → Past`) — grouped by era on Timeline, flat or grouped on Watchlist.
  - Title (`A → Z`, `Z → A`).
  - Completion status (`Unwatched First`, `Completed First`).
  - Release Date (enabled/shown for entries with verified `releaseDate` / `releaseYear`; entries lacking it sort deterministically to the end).

### FR-4: Upcoming Releases Handling
- **FR-4.1:** The data model supports four explicit release statuses:
  - `released` — confirmed already released.
  - `confirmed_upcoming` — officially dated future release.
  - `announced_tbd` — officially announced, no confirmed release date.
  - `speculative` — unconfirmed/rumored (hidden by default unless user explicitly opts in, and never styled as confirmed).
- **FR-4.2:** Upcoming entries display clear status badges and expected/confirmed release info **only when verified**. Unknown dates render as `"Date TBA"`.
- **FR-4.3:** An entry automatically transitions to standard released behavior once its verified `releaseDate` passes (or when updated in the catalog data). No promotional countdown popups, no lock screens, no modal hijacking.
- **FR-4.4:** *Avengers: Doomsday* remains a normal catalog entry (`era: "Multiverse Saga"`, `type: "Film"`, `universe: "Earth-616"`, `yearLabel: "2028"`).

### FR-5: Custom Detail Inspection
- **FR-5.1:** Clicking an entry row/card (outside the checkbox) opens a clean **Detail Drawer / Sheet** showing full metadata, timeline placement, universe info, episode progress (for series when defined), personal notes, completion timestamp, and quick actions (Mark Complete / In Progress / Add to Queue / Next & Previous chronological entry).
- **FR-5.2:** Missing metadata fields display subtle neutral text (`"Not recorded"`) or are cleanly omitted — never fabricated.

### FR-6: Analytics & Statistics
- **FR-6.1:** Overall completion summary (completed, in progress, remaining, completion %).
- **FR-6.2:** Progress breakdown by **Era** (9 groups with horizontal progress bars).
- **FR-6.3:** **Media Format Distribution** (total vs. completed per format).
- **FR-6.4:** **Universe Distribution** (top universes + grouped remainder).
- **FR-6.5:** **Chronological Decade Distribution** (in-universe `startYear` decades, clearly labeled `"In-Universe Era / Decade"` so it is never confused with real-world release decades).
- **FR-6.6:** **Recently Completed** feed (entries with non-null `completedAt`, sorted newest first; shows honest empty state when only legacy undated completions exist).

### FR-7: Settings, Backup & Data Portability
- **FR-7.1:** Theme selector: `Light`, `Dark`, `System`.
- **FR-7.2:** View preferences: default Watchlist layout (`List`, `Compact Grid`, `Detailed Grid`), optional completion celebration (`Off` by default / `Subtle confetti`).
- **FR-7.3:** **Export Data (JSON):** Downloads a timestamped, schema-versioned backup of all user progress, queue, notes, and settings.
- **FR-7.4:** **Import Data (JSON):** Validates uploaded file with Zod, previews summary (how many completed/in-progress/notes will be imported), and offers **Merge** or **Replace** modes before committing.
- **FR-7.5:** **Reset Progress:** Double-confirmed action that clears completion records, notes, and queue while offering a one-click "Export backup first" prompt.
- **FR-7.6:** **Dataset Info & About:** Dynamically displays catalog count (`179+`), schema version, storage engine status, and data source notes.

---

## 5. Non-Functional Requirements

| Category | Target |
| --- | --- |
| **Performance** | Initial render of 179+ entries `< 100 ms`; filter/search updates `< 16 ms` perceived latency; lazy-loaded poster images with explicit aspect ratios; virtualization threshold ready if catalog exceeds ~500 entries. |
| **Accessibility** | WCAG 2.1 AA contrast (`>= 4.5:1` body text, `>= 3:1` UI components/icons); full keyboard navigation; visible focus rings; ARIA labels/roles; `prefers-reduced-motion` support. |
| **Responsiveness** | First-class layouts for Desktop (`>= 1024px`), Tablet (`768px–1023px`), and Mobile (`< 768px`, tested down to `360px` wide). |
| **Offline / Resilience** | Zero runtime CDN dependency in production (bundled via Vite). App works offline after initial load; storage errors degrade gracefully with clear user warning. |
| **Data Integrity** | All catalog and import data validated at runtime/build time with Zod. Zero silent drops during migration. |
| **Maintainability** | Strict TypeScript, modular feature folders, zero duplicate filter logic, automated unit tests for migration/filtering/slugging. |
| **Deployment** | Static build deployed to Netlify (`dist/`) with SPA fallback (`_redirects` or hash routing). |

---

## 6. Navigation Structure

| Route / Section | Primary Icon (Lucide) | Purpose | Desktop | Mobile |
| --- | --- | --- | --- | --- |
| `/` — **Dashboard** | `LayoutDashboard` | Overview, continue watching, up next, quick stats, upcoming releases | Primary sidebar item | Bottom tab 1 |
| `/watchlist` — **Watchlist** | `CheckSquare` | Core to-do workspace: all/unwatched/in-progress/completed, search, filters, views | Primary sidebar item | Bottom tab 2 |
| `/timeline` — **Timeline** | `GitCommitVertical` | Era-grouped chronological reading/viewing stream with group progress | Primary sidebar item | Bottom tab 3 |
| `/explore` — **Explore** | `Compass` | Category browsing by universe, era, format, release status, instant search | Primary sidebar item | Bottom tab 4 |
| `/statistics` — **Statistics** | `BarChart3` | Completion analytics, era progress, format/universe/decade charts | Secondary sidebar item | Accessible via "More" sheet |
| `/settings` — **Settings** | `Settings` | Theme, preferences, JSON export/import, reset, dataset info | Footer sidebar item | Accessible via "More" sheet |

*(Mobile bottom navigation caps at 5 items: `Dashboard`, `Watchlist`, `Timeline`, `Explore`, `More` — keeping touch targets generous on 360px+ screens.)*

---

## 7. Primary User Workflows

1. **Daily Check-Off:** User opens app → Dashboard displays `Continue Watching` and `Up Next` → clicks checkbox on the next entry → instant visual feedback + toast with Undo → progress updates across Dashboard, Watchlist, Timeline, and Statistics immediately.
2. **Chronological Marathon:** User navigates to **Timeline** → picks an era (e.g., `MCU Phase Two`) → works sequentially through entries using the clean era progress bar (`12 / 32 completed`) → opens Detail Drawer on split shows like *Agents of S.H.I.E.L.D.* to track notes/progress.
3. **Targeted Filtering:** User opens **Watchlist** → filters by `Universe: Earth-10005` + `Format: Film` + `Status: Unwatched` → checks off completed movies → clicks `Reset Filters` to return to full list.
4. **Discovery:** User opens **Explore** → taps `Earth-616 Divergent` or `Animated Series` card → navigates directly to **Watchlist** pre-filtered to that slice.
5. **Backup & Device Move:** User opens **Settings** → clicks `Export Backup` → downloads `marvel-tracker-backup-YYYY-MM-DD.json` → on a new browser, clicks `Import Backup` → Zod validates → previews counts → chooses `Merge` or `Replace` → progress restored.
6. **Upgrading From Legacy App:** Returning user loads redesigned app on the same origin → migration detector finds `localStorage.watchedItems` (and `color-theme`) → maps titles to stable IDs inside IndexedDB → preserves theme → shows a one-time dismissible confirmation banner with exact migrated count and any unmatched keys (never silently discarding them).

---

## 8. Scope Boundaries

### In Scope (Redesigned App)
- Full React + TypeScript + Vite + Tailwind + Dexie architecture.
- All 6 sections (Dashboard, Watchlist, Timeline, Explore, Statistics, Settings).
- Complete feature parity with Phase 0 baseline + bug fixes.
- Optional episode/season progress tracking (user-friendly, non-intrusive, schema-ready).
- Manual Watch Queue / pinned entries + personal notes.
- Upcoming release status model (no fabricated dates).
- Automatic migration from legacy `localStorage`.
- JSON export/import backup & restore.
- Full responsive design & WCAG 2.1 AA accessibility.

### Explicitly Out of Scope
- User accounts, login, authentication, or OAuth.
- Cloud database, real-time cross-device sync, or backend API.
- Live scraping of external APIs (TMDB/OMDb) at runtime (may be considered as an optional future build-time script).
- Social features (friends, public profiles, reviews, ratings feed).
- Streaming links / piracy / video playback.
- Promotional popups, countdown timers, or film-specific edition themes.
- Speculative/rumored releases presented as confirmed canon.
