# UI / UX Specification — Marvel Multiverse Viewing Tracker

**Phase:** 1 (Planning & Specification — No Implementation)  
**Companion Docs:** [PRODUCT_SPECIFICATION.md](PRODUCT_SPECIFICATION.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)

---

## 1. Application Shell & Navigation Layout

### Desktop (`>= 1024px`)
```text
┌───────────────────┬────────────────────────────────────────────────────────┐
│ Sidebar (240px)   │ Top Bar (56px): Page Title · Quick Search · Theme      │
│                   ├────────────────────────────────────────────────────────┤
│ • App Name        │                                                        │
│   Marvel Tracker  │                                                        │
│                   │                                                        │
│   Dashboard       │          Main Content Area (max-w-1200px)              │
│   Watchlist  [179]│          Scrollable, clean padding (24px–32px)         │
│   Timeline        │                                                        │
│   Explore         │                                                        │
│   Statistics      │                                                        │
│ ───────────────── │                                                        │
│   Progress Card   │                                                        │
│   42 / 179 (23%)  │                                                        │
│   [████░░░░░░]    │                                                        │
│                   │                                                        │
│   Settings        │                                                        │
└───────────────────┴────────────────────────────────────────────────────────┘
```
- Sidebar displays live total count (`179` or current catalog length) and a compact progress widget at the bottom.
- Top bar provides the current page title (`<h1>`), a global quick-search trigger (`Cmd/Ctrl + K` or `/`), and a subtle theme toggle button.

### Tablet (`768px – 1023px`)
- Sidebar collapses to a `64px` icon-only rail with hover tooltips (`aria-label` on every link).
- Filters open in a `320px` opaque right-side drawer triggered by a `Filters` button in the toolbar.
- Detail view opens as a `420px` right-side overlay drawer.

### Mobile (`< 768px`)
```text
┌────────────────────────────────────┐
│ Top Bar (52px): Title  [🔍] [⋮]   │
├────────────────────────────────────┤
│                                    │
│      Main Content Area (16px pad)  │
│      Single-column list / cards    │
│                                    │
├────────────────────────────────────┤
│ Home | Watchlist | Timeline | ...  │  ← Bottom Nav (64px + safe area)
│  [1]     [2]        [3]   [4] [5]  │    (5th tab: "More" -> Stats/Settings)
└────────────────────────────────────┘
```
- Bottom navigation has 5 touch-friendly targets: **Dashboard**, **Watchlist**, **Timeline**, **Explore**, and **More** (opens a compact bottom sheet linking to **Statistics**, **Settings**, and quick Theme switch).
- **No floating filter button covering cards** — filter & search triggers sit cleanly in the page toolbar or top bar.
- Every drawer/sheet uses a **100% opaque** `--bg-surface-elevated` background (eliminating the Phase 0 text bleed-through defect).

---

## 2. Page-by-Page Specifications

### 2.1 Dashboard (`/`)
**Goal:** Instant orientation and one-tap progress action.

**Hierarchy (top to bottom):**
1. **Header Row:** Greeting / concise title (`"Your Marvel Watchlist"`) + subtitle (`"Pick up where you left off"`). Primary CTA button: `Go to Watchlist`.
2. **KPI Summary Row** (`grid-cols-2 lg:grid-cols-4`):
   - **Overall Progress** (`23%` + thin bar + `"42 of 179"`)
   - **Completed** (count)
   - **Remaining** (count — `not_started + in_progress`)
   - **In Progress** (count; clickable to jump to Watchlist `In Progress` tab)
3. **Two-Column Workspace** (`lg:grid-cols-3`, main 2 cols + side 1 col):
   - **Main Column:**
     - **Continue Watching** (only shown if any entries are `in_progress` or pinned in manual queue): compact cards with direct checkbox / resume action.
     - **Up Next (Chronological)** — next 5 `not_started` entries in canonical chronological order, each with a 1-click completion checkbox and `View all →` link to Timeline/Watchlist.
   - **Side Column:**
     - **Recently Completed** — last 5 entries with `completedAt` timestamps (honest empty state: *"Newly completed titles will appear here"* if user only has undated legacy imports).
     - **Upcoming Releases** — shown only when catalog contains verified `confirmed_upcoming` or `announced_tbd` entries; otherwise omitted or shows a quiet note (`"No dated upcoming releases recorded in local catalog"`). Never fabricates dates.
4. **Era Progress Strip:** Compact horizontal/grid overview of the 9 eras with mini progress bars; clicking any era opens **Timeline** scrolled/filtered to that era.

---

### 2.2 My Watchlist (`/watchlist`)
**Goal:** High-efficiency task manager for browsing, filtering, sorting, and checking off all Marvel entries.

**Layout & Hierarchy:**
1. **Status Tab Bar** (with live `tabular-nums` counts):
   - `All (179)` · `Unwatched` · `In Progress` · `Completed`
2. **Toolbar Row** (sticky below top bar on desktop):
   - Search input (inline clear `×` button when non-empty)
   - Compact inline selects on desktop (`Era`, `Universe`, `Formats` popover button with multi-select checkboxes + count badge)
   - `More Filters` button (tablet/mobile opens full Filter Drawer)
   - Sort dropdown (`Chronological ↑`, `Chronological ↓`, `Title A–Z`, `Title Z–A`, `Unwatched First`, `Completed First`, `Release Date` when available)
   - View Switcher segmented control: **List** (default) | **Compact Grid** | **Detailed Grid**
   - Overflow menu (`⋯`): `Mark filtered as completed`, `Reset filtered`, `Reset all progress` (all guarded by confirmation dialog)
3. **Active Filter Chips Row** (shown only when >= 1 filter is active):
   - Removable chips (e.g., `Universe: Earth-10005 ×`, `Format: Film ×`) + `Clear all` link
   - Dynamic result count (`"Showing 7 of 179 entries"`, `aria-live="polite"`)
4. **Content List / Grid:**
   - **List View (default — best for to-do speed):** Dense, scannable rows (`min-h-[56px]`) showing `[Checkbox]`, `Title`, `Year label`, `Format badge`, `Universe tag`, `Era tag` (hidden on small screens), optional `In Progress` / `Queued` indicator, and `⋯` / chevron button to open Detail Drawer.
   - **Compact Grid View:** 2 cols tablet / 3–4 cols desktop, crisp typography-first cards with top metadata row and bottom checkbox/status footer.
   - **Detailed Grid View:** 2 cols tablet / 3 cols desktop with optional `2:3` poster slot (neutral placeholder icon if `posterUrl` is absent), full metadata pills, synopsis (if present), and quick action buttons.
5. **Pagination / Virtualization Note:** At 179 entries, standard rendering is fast (`< 25 ms`). Architecture supports optional `@tanstack/react-virtual` if the catalog grows beyond ~500 entries.

---

### 2.3 Chronological Timeline (`/timeline`)
**Goal:** A calm, distraction-free chronological sequence grouped cleanly by Era without the Phase 0 split-divider bug.

**Layout & Hierarchy:**
1. **Top Toolbar:**
   - Quick jump **Era Selector Pills / Dropdown** (smooth-scrolls to any of the 9 eras)
   - Search input + `Show Unwatched Only` toggle + Order toggle (`Past → Future` / `Future → Past`)
   - `Expand All` / `Collapse All` era sections
2. **Collapsible Era Groups** (strictly **1 group per era — 9 total**, solving the Phase 0 `11` asc / `17` desc fragmentation bug):
   - Sticky group header showing: `Era Name`, `Time Span` (computed from group entries' `startYear` min–max), `Completed / Total` ratio (accurate to the **filtered** items inside that era), mini progress bar, and subtle chevron toggle.
   - Inside each era, entries are sorted monotonically by `chronologyOrder` (ascending or reversed when descending).
   - Subtle vertical `1px` neutral timeline rail on the left connecting crisp circular status dots (empty = `not_started`, blue = `in_progress`, emerald check = `completed`).
   - Clicking an entry opens the Detail Drawer; clicking the checkbox toggles completion in place.
3. **Chronological Notes:** Entries whose in-universe `startYear` differs from adjacent eras (e.g., `Avengers: Endgame (Prologue)` or `Your Friendly Neighborhood Spider-Man (S1–S2)`) stay in their assigned era block and may carry a quiet tooltip/note in the Detail Drawer explaining their timeline placement.

---

### 2.4 Explore (`/explore`)
**Goal:** Browse Marvel canon by category without manually combining dropdowns.

**Layout & Hierarchy:**
1. **Prominent Search Bar** with instant grouped results (dropdown or live filtered section showing matching titles, eras, universes, and formats).
2. **Browse by Era (9 cards):** Title, entry count, completed ratio, mini progress bar → navigates to `/watchlist?era=...` or `/timeline#...`.
3. **Browse by Media Format (9 cards):** Lucide icon, format name, count, completion bar → navigates to `/watchlist?type=...`.
4. **Browse by Universe (grouped):**
   - *Primary Continuity:* `Earth-616` (108), `Earth-616 Divergent` (16)
   - *Major Alternate Realities:* `Earth-10005` (7), `Earth-688B` (6), `Earth-TRN414` (5), `Earth-26320` (4), `Earth-96283` (3), etc.
   - *Multiverse & Non-Earth:* `Alternate Universe` (5), `Multiverse` (4), `TVA` (1), `Earth-616/688B` (1)
   - Clicking any universe card opens `/watchlist?universe=...`.
5. **Quick Collections (Preset Views):**
   - `Movies Only (79)`, `Live-Action TV (47)`, `Animated Canon (12)`, `Shorts & Specials (12)`, `Tie-In Comics (24)`, `Upcoming / TBA`.

---

### 2.5 Statistics (`/statistics`)
**Goal:** Honest, readable analytics about both the catalog and personal viewing progress.

**Layout & Hierarchy:**
1. **Summary Strip (4 KPI Cards):** Total Entries, Completed (`%`), In Progress, Remaining.
2. **Primary Visualization Row** (`grid-cols-1 lg:grid-cols-2`):
   - **Completion by Era** — Horizontal stacked/progress bar chart (Recharts) showing completed vs. remaining across all 9 eras.
   - **Media Format Breakdown** — Horizontal bar or clean legend doughnut chart showing completed vs. total for each of the 9 formats.
3. **Secondary Visualization Row** (`grid-cols-1 lg:grid-cols-2`):
   - **Universe Distribution** — Top 8 universes by entry count + `"Other (15)"` rollup so labels never overlap.
   - **In-Universe Chronological Decades** — Bar chart explicitly titled *"Entries by In-Universe Decade"* (`Ancient (BC)`, `500s`, `1940s`–`2020s`) with a clear caption distinguishing it from real-world release dates.
4. **Optional Rank / Milestone Card:** Restrained progress milestone indicator (e.g., *"Milestone: 1 of 8 — Recruited Asset"* with an option to toggle Marvel-themed rank labels off in Settings).
5. **Recently Completed List:** Displays up to 10 entries sorted by `completedAt` descending (or honest note if completions came from undated Phase 0 migration).

---

### 2.6 Settings (`/settings`)
**Goal:** Clean preferences and safe, transparent local data management.

**Sections (single-column centered `max-w-[720px]`):**
1. **Appearance:** Theme selector segmented buttons (`Light` | `Dark` | `System`).
2. **Display & Workflow:**
   - Default Watchlist view (`List` | `Compact Grid` | `Detailed Grid`)
   - Completion toast duration / Celebration effects (`Off` default | `Subtle confetti`)
   - Show Marvel-themed progress rank labels (`On` | `Off`)
   - Show speculative upcoming entries (`Off` default)
3. **Data Backup & Restore:**
   - **Export Backup (JSON):** Immediate download with item count preview (`"42 completed, 1 in progress, 3 notes"`).
   - **Import Backup (JSON):** File picker → Zod validation → preview modal showing diff (`Merge` vs. `Replace`).
   - **Legacy Migration Status:** Shows if legacy `localStorage.watchedItems` was detected/migrated, plus option to view any unmapped legacy keys (if any) or download raw legacy backup.
4. **Danger Zone:**
   - **Reset All Watch Progress:** Opens confirmation modal offering *"Export Backup First"* + destructive confirm input/button.
5. **Dataset & About:**
   - Dynamic catalog count (`179 entries`), schema version, storage engine (`IndexedDB via Dexie` or fallback indicator), last migration date, and honest disclaimer noting that real-world release dates/posters are only shown when verified.

---

## 3. Custom Content Card System

All cards share a single composable primitive architecture (`ContentCard` + `StatusControl` + `FormatBadge` + `UniverseTag`).

### 3.1 Common Anatomy
- **Identity:** Title (`--text-card-title`), optional subtitle/part note.
- **Metadata Row:** `yearLabel` (in-universe), `FormatBadge`, `UniverseTag`, `era` label.
- **Release Metadata (when available):** Confirmed `releaseYear` / `releaseDate` + `releaseStatus` badge. Never shows fake dates.
- **Status Control:** Accessible checkbox (`not_started` / `in_progress` / `completed`) with `40px+` tap target.
- **Detail Trigger:** Clicking card body or chevron button opens the **Detail Drawer**.

### 3.2 Content-Type Variations
| Content Type | Card Treatment | Specific Features |
| --- | --- | --- |
| **Movie** (`Film`, `Animated Film`) | Standard binary card (`not_started` ↔ `completed`). | Shows runtime in Detail Drawer *only if* `runtimeMinutes` is provided. |
| **Short / Special** (`Short`, `Animated Short`, `Special`) | Compact binary card; subtle badge distinguishes short-form/special. | Same binary toggle; quick check-off optimized for marathon sessions. |
| **TV / Animated / Digital Series** (`TV Series`, `Animated Series`, `Digital`) | Supports **3-state tracking** (`not_started`, `in_progress`, `completed`). | Optional **Episode / Part Progress** bar (e.g., `4 / 10 eps`) when `totalEpisodes` metadata exists; otherwise manual `In Progress` toggle + free-text progress note (e.g., `"Stopped at S1E5"`). Note: Split entries already in `data.js` (like `Agents of S.H.I.E.L.D. (S1E1–7)`) work cleanly as individual trackable units! |
| **Tie-In Comic** (`Comic`) | Standard binary card with `BookOpen` icon and subtle *"Reading"* terminology in Detail Drawer (`"Mark as read"`). | Clearly labeled as tie-in comic so users can filter comics out when doing a screen-only watch. |

### 3.3 Upcoming Release Card Treatment
| `releaseStatus` | Badge Style | Date Display | Checkbox Behavior |
| --- | --- | --- | --- |
| `released` | None (clean default) | Shows `releaseDate` / `releaseYear` if verified | Normal enabled checkbox |
| `confirmed_upcoming` | Amber `Upcoming` badge (`Calendar` icon) | Confirmed date (e.g., `"Dec 2027"`) | Disabled by default with helper tooltip `"Not yet released"` (user can still add to queue/bookmark!) |
| `announced_tbd` | Neutral `Announced` badge | `"Date TBA"` | Disabled by default, queueable |
| `speculative` | Muted dashed border + `Unconfirmed` badge | `"Unconfirmed"` | Hidden unless enabled in Settings; disabled |

- **No countdown timers, no modal popups, no special glowing cards** for any film — including *Avengers: Doomsday*, which transitions and renders as a completely standard catalog entry.
- Once a `confirmed_upcoming` entry's verified `releaseDate` is in the past (compared against client local date), it automatically renders as `released` with an enabled checkbox.

---

## 4. Detail Drawer / Sheet

Clicking any entry opens a slide-over drawer (`420px` desktop/tablet, `90vh` bottom sheet mobile):
- **Header:** Optional `2:3` poster thumbnail (or clean icon tile), Title, Format + Universe + Era badges, Close button.
- **Primary Status Control:** Segmented buttons (`Not Started` | `Completed`, plus `In Progress` for series) + `Add to Up Next` / `Pinned` toggle.
- **Metadata Grid:**
  - *In-Universe Timeframe:* `yearLabel` (always present)
  - *Universe / Continuity:* `universe` (always present)
  - *Era / Saga:* `era` (+ `phase` / `saga` if present)
  - *Real-World Release:* `releaseDate` / `releaseYear` (or `"Not recorded"`)
  - *Completed On:* Formatted date from `completedAt` (or `"Undated (migrated)"` if `null`)
- **Episode Progress Section** (series only): Progress bar & unit stepper when `totalEpisodes` exists, OR optional user-entered `"Watched up to..."` episode marker field (`currentUnitNote`).
- **Personal Notes:** Auto-saving textarea stored in IndexedDB (`userProgress.notes`).
- **Chronological Navigation Footer:** `← Previous Entry` and `Next Entry →` buttons in canonical timeline order.

---

## 5. Dialogs, Empty States & Feedback States

- **Confirmation Dialogs:** Used for bulk mark-complete, reset filtered, and reset all progress. Displays exact item count (`"Mark 16 entries in MCU Phase One as completed?"`), optional `Export Backup First` button for full reset, `Cancel` (focused by default for destructive actions), and action button.
- **Toast Notifications:**
  - Single check-off: `"Marked Iron Man as watched"` + **[Undo]** button (`5s`).
  - Bulk update: `"Marked 16 entries as completed"` + **[Undo]** button (`7s`).
  - Export/Import/Error toasts with clear plain-language copy.
- **Empty States:**
  - *No search/filter matches:* `SearchX` icon + `"No entries match your filters"` + active filter summary + `Reset Filters` button.
  - *Empty `In Progress` tab:* `PlayCircle` icon + `"Nothing in progress yet"` + `"Mark any series as In Progress from its detail panel."`
  - *Empty `Completed` tab:* `CheckCircle2` icon + `"No entries completed yet"` + `Go to Watchlist` button.
  - *Empty `Recently Completed`:* Neutral text explaining newly completed titles will appear here.
- **Loading & Error States:**
  - Brief skeleton shimmer rows during async IndexedDB hydration (`< 50 ms` typical; no jarring flash).
  - Storage fallback banner if IndexedDB is blocked (e.g., private browsing restriction): informs user changes may not persist and offers JSON export.
  - React Error Boundary at app root with `"Reload App"` and `"Export Emergency Backup"` actions.
