# Phase 0 — Technical Audit Report: Marvel Multiverse Holo-Database

**Audit Date:** December 20, 2026  
**Scope:** Baseline cleanup of obsolete *Avengers: Doomsday Edition* promotional elements + full source-level technical audit of the existing application.  
**Constraint Compliance:** No UI redesign, no framework migration, no storage replacement, no dataset modifications, and no new dependencies.

---

## 1. Project Overview

The **Marvel Multiverse Holo-Database** is a static, single-page chronological watchlist built with HTML5, vanilla JavaScript, custom CSS, Tailwind CSS (Play CDN), Chart.js, and `canvas-confetti`. It tracks **179 canonical Marvel entries** across 9 eras, 9 media formats, and 23 universe labels, storing user progress and UI preferences exclusively in `localStorage`.

### Cleanup Summary (Doomsday Edition Removal)

The following obsolete promotional elements were removed while keeping `Avengers: Doomsday` in `data.js` as a standard entry:

| File | Removed Elements |
| --- | --- |
| `index.html` | `#doomsday-modal-backdrop` / `#doomsday-modal-card` popup modal, threat/directive copy, countdown digit grid, acknowledge/dock button, `#doomsday-trigger-btn` header pill, unused Tailwind `colors.doom` palette tokens, and "Doomsday Edition" title/footer branding. |
| `js/main.js` | `DOOMSDAY_TARGET` constant, `wasDoomsdayReleased`, `autoDockTimeout`, Doomsday DOM selectors, `initDoomsdayTimer()`, `openDoomsdayModal()`, `closeDoomsdayModal()`, `dockDoomsdayModal()`, `initDoomsdayModalLifecycle()`, card `LOCKED` badge conditional, card click-to-open-modal listener, unused `case "lock"` SVG icon, and Doomsday header/section comments. |
| `css/style.css` | `.doomsday-modal-backdrop`, `.doomsday-modal-content` (+ `.docking`, `::before` scanline, `@keyframes doomsday-scan`), `.doomsday-digit-card`, `.doomsday-digit-val`, `.doomsday-header-pill` (+ `.dock-received`, `@keyframes dock-ping`), `.timeline-card[data-title*="Doomsday"]`, unused `.pulse-beacon` / `@keyframes beacon-pulse`, and Doomsday comments. |
| `README.md` | Rewritten to reflect the actual baseline application and remove all obsolete Doomsday Edition promotional descriptions. |

**Preservation check:** `data.js` is completely untouched (`git status` clean for `data.js`). `Avengers: Doomsday` remains at index `176` (`era: "Multiverse Saga"`, `type: "Film"`, `universe: "Earth-616"`, `year: "2028"`, `startYear: 2028`) and now behaves identically to every other entry with a standard unlocked checkbox.

**Remaining `doom` matches across source files:** Only `data.js:1430` (`title: "Avengers: Doomsday"`).

---

## 2. Current Architecture

The application follows a **single-file procedural script** pattern inside a `DOMContentLoaded` listener (`js/main.js`) operating on a global static array (`marvelData` from `data.js`) and directly mutating DOM nodes declared in `index.html`.

### Initialization Flow
1. `index.html` loads Tailwind Play CDN + inline config, Chart.js, `canvas-confetti`, Google Fonts, `css/style.css`, `data.js`, and `js/main.js`.
2. On `DOMContentLoaded`, `init()` executes sequentially:
   - `initDarkMode()` — reads `localStorage["color-theme"]` or OS `prefers-color-scheme`, sets `html.dark`, toggles sun/moon SVGs.
   - `initAnalyticsToggle()` — reads `localStorage["analytics-collapsed"]` (defaults to collapsed), binds toggle button.
   - `populateFilters()` — extracts unique `era`, `universe`, and `type` values from `marvelData` and populates both desktop and mobile controls.
   - `setupEventListeners()` — attaches handlers for theme, search, dropdowns, mobile drawer, resets, unwatched toggle, sort toggle, format pills, checkbox delegation, and bulk actions.
   - `createCharts()` — instantiates Chart.js bar (`#releasesByDecadeChart`) and doughnut (`#mediaTypeChart`) instances with theme-aware colors.
   - `applyFilters()` — runs initial filter → sort → `renderTimeline()` → `updateCharts()` → `updateProgress()`.
   - Registers a global `keydown` listener for `Escape` to close the mobile drawer.

### State Management
All runtime state lives in closure variables inside `js/main.js`:
- `decadeChart`, `typeChart`: Chart.js instances.
- `selectedTypes`: `Set<string>` of active media-format filters.
- `sortAscending`: `boolean` (default `true`).
- `unwatchedOnly`: `boolean` (default `false`).
- `watchedItems`: `Record<string, true>` loaded from `localStorage.getItem("watchedItems")`.

DOM inputs (`searchInput.value`, `eraSelect.value`, `universeSelect.value`) act as the **source of truth** for search, era, and universe filters, manually synchronized with their mobile counterparts in event listeners.

### Rendering, Filtering & Sorting
- **Filtering (`applyFilters`)**: Filters `marvelData` by substring match (`title`, `year`, `universe`, `era` — case-insensitive), exact `era`, exact `universe`, `selectedTypes.has(type)`, and `!watchedItems[title]` when `unwatchedOnly` is active.
- **Sorting (`applyFilters`)**: Copies filtered array and sorts purely numerically by `a.startYear - b.startYear` (or reverse). Does **not** perform secondary sorting by era or original index, though JavaScript `Array.prototype.sort` is stable in ES2019+.
- **Rendering (`renderTimeline`)**: Clears `#timeline-container` via `innerHTML = ""` and appends fresh `.era-divider` and `.timeline-item` nodes on every filter/sort change. Individual checkbox clicks mutate the card's `.watched` class directly in place (unless `unwatchedOnly` is active, in which case `applyFilters()` re-renders the list).
- **Analytics (`updateCharts`)**: Aggregates filtered items by decade (`Math.floor(startYear / 10) * 10`, grouping `<= 0` under `"Ancient (BC)"`) and by `type`, then updates both Chart.js datasets. Note that `toggleDarkMode()` destroys and recreates both charts to apply updated theme colors.

---

## 3. Complete Feature Inventory

| Category | Feature | Desktop | Mobile (`< 1024px`) | Verified |
| --- | --- | :---: | :---: | :---: |
| Watchlist | Chronological timeline with era dividers | Yes | Yes | Yes |
| Watchlist | Individual watched checkbox + strikethrough/dimming | Yes | Yes | Yes |
| Watchlist | Confetti burst on checking an entry | Yes | Yes | Yes |
| Watchlist | Header progress counter (`watched/total %`) | Yes (`>= 1024px`) | Hidden | Yes (desktop) |
| Watchlist | Bulk **Mark All Watched** & **Reset Watched** | Yes | Hidden | Yes (desktop) |
| Filtering | Keyword search (`title`, `year`, `universe`, `era`) | Yes | Yes (drawer) | Yes |
| Filtering | Clear search `×` button | Yes | Missing | Yes (desktop) |
| Filtering | Era / Saga dropdown | Yes | Yes (drawer) | Yes |
| Filtering | Universe Sector dropdown | Yes | Yes (drawer) | Yes |
| Filtering | Multi-select Media Format pills | Yes | Yes (drawer) | Yes |
| Filtering | Clear formats (`All`) button | Yes | Missing | Yes (desktop) |
| Filtering | **Show Unwatched Only** toggle | Yes | Yes (drawer) | Yes |
| Filtering | Chronological sort (`Past → Future` / `Future → Past`) | Yes | Missing | Yes (desktop) |
| Filtering | **Reset Filters** button | Yes (sidebar + empty state) | Empty state only | Yes |
| Analytics | Collapsible analytics section (persisted) | Yes | Yes | Yes |
| Analytics | Clearance Rank badge (8 tiers) + progress bar | Yes | Yes | Yes |
| Analytics | Releases by Decade bar chart (Chart.js) | Yes | Yes | Yes |
| Analytics | Media Format Distribution doughnut chart (Chart.js) | Yes | Yes | Yes |
| Appearance | Dark / light theme toggle (persisted) | Yes | Yes | Yes |
| Navigation | Floating **Filters & Search** bottom-sheet drawer | Hidden (`>= 1024px`) | Yes | Yes |

### Clearance Rank Tiers (`updateProgress`)
| Percentage | Rank Title |
| --- | --- |
| `0%` | Level 1 - Civilian Contact |
| `> 0% – 14%` | Level 2 - Recruited Asset |
| `15% – 29%` | Level 3 - Field Agent |
| `30% – 49%` | Level 5 - Strike Team Operative |
| `50% – 69%` | Level 7 - Tactical Command |
| `70% – 84%` | Level 8 - Regional Specialist |
| `85% – 99%` | Level 10 - S.H.I.E.L.D. Director |
| `100%` | Omnipresent - The Watcher |

---

## 4. File-by-File Explanation

| File | Size (approx.) | Role & Notes |
| --- | --- | --- |
| `index.html` | 686 lines (after cleanup) | Page shell, inline SVG favicon, Tailwind Play CDN + config (`xs: "420px"` breakpoint), CDN script imports, sticky header, collapsible analytics panel, 4-column responsive workspace (`lg:col-span-1` sidebar + `lg:col-span-3` timeline), mobile bottom-sheet drawer, floating mobile trigger button, and footer. |
| `js/main.js` | 800 lines (after cleanup) | Complete client-side application logic: inline SVG icon helper library (13 icons), theme and analytics toggles, filter population, timeline HTML generation, progress/rank calculation, Chart.js setup/updates, filtering/sorting, mobile drawer handling, and event listeners. |
| `css/style.css` | 685 lines (after cleanup) | `@import` of Google Fonts (duplicate of `index.html`), `:root` design tokens, background grid pattern, scrollbar styling, header & action buttons, panels/inputs/selects/media pills, timeline rail & era banners & cards, custom SVG-backed checkboxes, mobile bottom-sheet drawer & floating button, progress bar, and `.chart-container` height (`220px`). |
| `data.js` | 1,452 lines | Defines global `const marvelData = [...]` with 179 canonical entries. Zero external dependencies. |
| `images/my_banner.jpg` | 11.54 MB | Used only in `README.md`. Not referenced by the web app. |
| `images/Temporal_Loom.webp` | 313 KB | Previously used in `README.md`. Not referenced by the web app. |
| `images/coding.jpg` | 173 KB | Unreferenced anywhere in the repo. |
| `images/hud.avif` | 101 KB | Unreferenced anywhere in the repo. |
| `README.md` | Updated | Current baseline documentation. |

---

## 5. Dataset Structure (`data.js`)

- **Total entries:** `179`
- **Schema uniformity:** 100% of entries have the exact same 6 keys: `era` (string), `title` (string), `type` (string), `universe` (string), `year` (string), `startYear` (number).
- **Missing/empty fields:** `0`
- **Duplicate titles:** `0`
- **Era contiguity in raw file:** Contiguous (9 eras in chronological block order).
- **`startYear` range:** `-1260` to `2029`.

### Breakdown by Era (9)
| Era | Count |
| --- | ---: |
| `Ancient` | 2 |
| `WWII` | 4 |
| `Foundations` | 7 |
| `1990s` | 4 |
| `Pre-MCU Legacy` | 19 |
| `MCU Phase One` | 16 |
| `MCU Phase Two` | 32 |
| `MCU Phase Three` | 43 |
| `Multiverse Saga` | 52 |

### Breakdown by Media Format (9)
| Format | Count |
| --- | ---: |
| `Film` | 79 |
| `TV Series` | 47 |
| `Comic` | 24 |
| `Short` | 9 |
| `Animated Series` | 8 |
| `Digital` | 5 |
| `Special` | 3 |
| `Animated Film` | 2 |
| `Animated Short` | 2 |

### Breakdown by Universe Identifier (23)
`Earth-616` (108), `Earth-616 Divergent` (16), `Earth-10005` (7), `Earth-688B` (6), `Earth-TRN414` (5), `Alternate Universe` (5), `Earth-26320` (4), `Multiverse` (4), `Earth-96283` (3), `Earth-828` (2), `Earth-92131` (2), `Earth-701306` (2), `Earth-121698` (2), `Earth-121347` (2), `Earth-120703` (2), `Earth-1610B` (2), `Earth-400083` (1), `Earth-58627` (1), `Earth-700974` (1), `Earth-TRN554` (1), `TVA` (1), `Earth-616/688B` (1), `Earth-17315` (1).

### Decade Distribution (derived from `startYear`)
`Ancient (BC)`: 1, `500s`: 1, `1940s`: 4, `1960s`: 3, `1970s`: 2, `1980s`: 2, `1990s`: 5, `2000s`: 21, `2010s`: 88, `2020s`: 52.

### Metadata & Ordering Anomalies
1. **Non-monotonic `startYear` in raw `data.js`:** Index `127` (`Avengers: Endgame (Prologue)`, `era: "Multiverse Saga"`, `startYear: 2018`) follows index `126` (`Helstrom (Season 1)`, `era: "MCU Phase Three"`, `startYear: 2020`).
2. **5 `year` vs `startYear` mismatches:**
   - `Captain America: First Vengeance` — `year: "1933–1944"`, `startYear: 1942`
   - `Your Friendly Neighborhood Spider-Man (S1–S2)` — `year: "c. 2015–2016"`, `startYear: 2023`
   - `Deadpool & Wolverine` — `year: "2018, 2024"`, `startYear: 2024`
   - `Wonder Man` — `year: "2026–2027"`, `startYear: 2027`
   - `VisionQuest` — `year: "2025–2028"`, `startYear: 2028`
3. **Typography inconsistencies:**
   - 5 titles use curly apostrophes (`’`): `Marvel’s Ant-Man Prelude`, `X-Men ’97`, `A Funny Thing Happened on the Way to Thor’s Hammer`, `Fury’s Big Week`, `Ultron Prelude – This Scepter’d Isle`.
   - 2 titles use straight apostrophes (`'`): `Marvel's Black Widow Prelude`, `Peter's To-Do List`.
   - Season notation varies: `(Seasons 1-2)`, `(Seasons 1–3)`, `(S1)`, `(S1–S2)`, `S1E1`, `(S1E1–7)`, `(Season 1)`.
4. **Mixed universe taxonomy:** Non-Earth labels (`Alternate Universe`, `TVA`, `Multiverse`) and combined label (`Earth-616/688B`) coexist with Earth designations.
5. **Non-standard `year` strings:** 44 entries use ranges, seasons, approximations (`c. 1987`), commas (`1973, 2023`), or prose (`Outside Time`).
6. **Hardcoded count references:** `179` is hardcoded in `index.html` (lines 75, 95, 210, 479) and `js/main.js` (line 781 `confirm()` string).

### Adding New Entries Safely
1. Append/insert an object with all 6 required fields (`era`, `title`, `type`, `universe`, `year`, `startYear`).
2. Ensure `title` is **strictly unique** (used as the `localStorage` key and DOM `data-title` selector).
3. Avoid raw `"` characters inside `title` (would break `data-title="${item.title}"` HTML attributes).
4. Set `startYear` to a valid number (`< 0` for BC years).
5. Update hardcoded `179` strings in `index.html` and `js/main.js` (until replaced by dynamic `marvelData.length`).

---

## 6. Persistence Architecture

| `localStorage` Key | Value Format | Read | Write | Delete |
| --- | --- | --- | --- | --- |
| `watchedItems` | JSON object `{ [title: string]: true }` | `js/main.js:9` | `js/main.js:771, 785` | `js/main.js:794` |
| `color-theme` | `"dark"` \| `"light"` | `js/main.js:146` | `js/main.js:165` | Never |
| `analytics-collapsed` | `"true"` \| `"false"` | `js/main.js:176` | `js/main.js:185` | Never |

### Limitations & Data-Loss Risks
- **No `try/catch` around `JSON.parse`:** Corrupted `watchedItems` JSON in `localStorage` crashes `init()` on load.
- **No schema versioning or migration:** Future redesigns adding notes, ratings, watch dates, or custom lists cannot cleanly migrate without a versioned wrapper.
- **Orphaned keys on rename/delete:** `updateProgress()` counts `Object.keys(watchedItems).length`, not keys matching current `marvelData` entries, so stale keys inflate counts and percentages (potentially > 100%).
- **No cross-device sync or backup/restore:** Clearing site data permanently loses watch history.
- **No `localStorage` availability guard:** Restricted privacy modes throwing `SecurityError` or `QuotaExceededError` are unhandled.

---

## 7. UI Component Breakdown

- **Header (`.main-header`)**: Sticky top bar (`z-30`) with blurred glass background, branding (`MARVEL MULTIVERSE`), desktop-only progress pill, analytics toggle button, and theme toggle button.
- **Analytics Panel (`#analytics-section`)**: Collapsible card with Clearance Rank badge, numeric completion readout, progress bar, and two `220px`-tall Chart.js canvases (`#releasesByDecadeChart`, `#mediaTypeChart`).
- **Desktop Sidebar (`<aside>`)**: Sticky left column (`lg:col-span-1`, `lg:top-20`) containing `#reset-filters`, keyword search + clear button, era select, universe select, media-format multi-select pills + `All` button, unwatched toggle, chronological sort toggle, and a separate utility card for **Mark All Watched** / **Reset Watched**.
- **Timeline Stream (`<section>`)**: Summary bar (`Timeline Stream` + `#timeline-counter`), vertical emerald rail (`#timeline-container.timeline-rail`), `.era-divider` banners, `.timeline-item` cards with glowing dot nodes, metadata badges (year, universe, format), title, and custom checkbox. Includes `#no-results` empty state with reset button.
- **Mobile Bottom-Sheet Drawer (`#mobile-drawer-backdrop` / `#mobile-drawer`)**: Triggered by floating bottom-center `#open-mobile-filter-btn` below `1024px`. Contains search, era select, universe select, format pills, unwatched toggle, and `Apply Filters & Close` button.
- **Footer**: Centered minimal footer displaying title and subtitle.

---

## 8. Existing Dependencies

| Dependency | Delivery | Purpose | Risk / Notes |
| --- | --- | --- | --- |
| Tailwind CSS (Play CDN) | `https://cdn.tailwindcss.com` | Utility CSS | Runtime JIT compilation in browser; not recommended for production; no offline support; unpinned version. |
| Chart.js | `https://cdn.jsdelivr.net/npm/chart.js` | Bar & doughnut charts | Unpinned major/minor version; CDN failure breaks `createCharts()` and halts `init()`. |
| `canvas-confetti` | `https://cdn.jsdelivr.net/npm/canvas-confetti@1.5.1/...` | Completion confetti | Pinned; purely cosmetic; CDN failure throws `ReferenceError` on checkbox check. |
| Google Fonts | `fonts.googleapis.com` (`Inter`, `Orbitron`, `Rajdhani`) | Typography | Loaded **twice** (both `index.html` `<link>` and `css/style.css` `@import`). |

---

## 9. Technical Limitations & 10. Identified Bugs and Risks

### Functional & Logic Bugs
1. **Era-divider splitting on sort (confirmed live):** Sorting strictly by `startYear` splits eras into **11** dividers in ascending order (`MCU Phase Three` and `Multiverse Saga` appear twice) and **17** dividers in descending order (5 eras fragmented).
2. **Inaccurate `eraCount` on split dividers:** `items.filter(i => i.era === currentEra).length` displays the *total* count for the entire era on every split banner (e.g., both `MCU Phase Three` headers show `(43)` and both `Multiverse Saga` headers show `(52)`).
3. **Unescaped `innerHTML` and attribute interpolation:** `item.title`, `item.era`, `item.universe`, `item.year`, and `item.type` are injected directly into template literals without escaping. Any title containing `"` breaks `data-title`.
4. **Hardcoded `179` counts:** In `index.html` and the `Mark All Watched` `confirm()` prompt.
5. **No `JSON.parse` / CDN failure guards:** Corrupt `localStorage` or blocked CDNs (`Chart`, `confetti`) throw uncaught exceptions.
6. **Stale `watchedItems` inflation:** `Object.keys(watchedItems).length` counts keys that no longer exist in `marvelData`.
7. **Theme toggle chart rebuild:** `toggleDarkMode()` destroys/recreates charts and calls `applyFilters()`, unnecessarily rebuilding the entire timeline DOM on theme switch.
8. **Duplicate `searchTerm` matching gap:** Search checks `title`, `year`, `universe`, and `era`, but does **not** check `type` (format) or handle curly vs. straight apostrophe normalization (searching `"Peter's"` works, searching `"Thor's"` misses `"Thor’s"`).

### CSS, Visual & Responsive Issues
1. **Mobile drawer readability (confirmed live at `390x844`):** The drawer background/layering lets underlying timeline card text bleed through behind the filter labels (`KEYWORD SEARCH`, `ERA / SAGA`, `UNIVERSE SECTOR`), degrading legibility.
2. **Desktop sidebar utility button wrapping (confirmed live at `1036x866`):** `"Mark All Watched"` and `"Reset Watched"` wrap across two lines inside the narrow `lg:col-span-1` panel and sit close to the bottom edge.
3. **Duplicate `:root` custom properties:** `--accent-emerald` and `--accent-emerald-glow` are declared twice inside `:root` (`css/style.css:26-27` overwritten by lines `37-38`), so light mode inherits the dark accent tokens via CSS variables.
4. **Duplicate Google Fonts request:** Imported in both `index.html` and `css/style.css`.
5. **Light-mode watched card background:** `.timeline-card.watched` uses a hardcoded dark translucent background `rgba(13, 19, 34, 0.35)` even in light mode.
6. **Chart tooltip accent mismatch in light mode:** Tooltip `titleColor` and `borderColor` hardcode `#10b981` regardless of theme.

### Accessibility Gaps
- Missing `aria-pressed` state on `.media-pill` multi-select buttons.
- Missing `aria-expanded` / `aria-controls` on `#toggle-analytics-btn` and `#open-mobile-filter-btn`.
- Missing `role="dialog"`, `aria-modal="true"`, and focus trapping on `#mobile-drawer`.
- Missing `aria-label` on `#close-mobile-drawer-btn` and `#clear-search-btn`.
- Checkbox `<label>` wrappers contain no visible or screen-reader text identifying *which* entry is being checked (only a `title` attribute).
- Low contrast on dimmed `.timeline-card.watched` (`opacity: 0.55`).
- No `prefers-reduced-motion` guard for transitions or confetti.

### Unused / Bloated Assets
- `images/my_banner.jpg` is **11.54 MB** and unused by the web app (only referenced in `README.md`).
- `images/Temporal_Loom.webp` (313 KB), `images/coding.jpg` (173 KB), and `images/hud.avif` (101 KB) are unused by the web app.

### Code Quality & Maintainability
- All JS lives in a single 800-line closure with duplicated desktop/mobile event wiring.
- Missing modular separation between data layer, state/store, filtering engine, persistence, and UI rendering.
- No automated unit or end-to-end tests.

---

## 11. Live Verification Results

Verified against a local Python static HTTP server (`http://localhost:8765/`) in a real headless browser across desktop (`1036x866`) and mobile (`390x844`) viewports:

| # | Check | Result | Observed Evidence |
| --- | --- | :---: | --- |
| 1 | No Doomsday popup / countdown / header pill on load or after 5s | PASS | `0` matching modal/countdown/popup/doomsday elements. |
| 2 | Console errors | PASS | `0` JavaScript runtime errors reported across all steps. |
| 3 | Initial render & ascending era dividers | PASS | `0/179 (0%)`, `179 of 179 entries`, **11** `.era-divider` elements rendered. |
| 4 | `Avengers: Doomsday` normal unlocked card | PASS | Unlocked enabled checkbox, no lock badge, clicking card title triggers `0` modals. |
| 5 | Individual watched toggle | PASS | Checking `Avengers: Doomsday` & `Iron Man` → `2/179 (1%)`, `.watched` applied. |
| 6 | Persistence after reload | PASS | Both entries remained checked (`2/179 (1%)`) after full page reload. |
| 7 | Search & clear search | PASS | `"Spider-Man"` → `12 of 179 entries`; clear restored `179 of 179`. |
| 8 | Era filter | PASS | `"MCU Phase One"` → `16 of 179 entries`. |
| 9 | Universe filter | PASS | `"Earth-10005"` → `7 of 179 entries`. |
| 10 | Media format multi-select | PASS | `"Film"` (`79`) + `"Comic"` (`24`) → `103 of 179 entries`; `"All"` restored `179`. |
| 11 | Unwatched-only toggle | PASS | Dropped from `179` to `177 of 179 entries` with 2 watched. |
| 12 | Chronological sorting | PASS | `"Future → Past"` put `Logan` (2029) first with **17** `.era-divider` elements. |
| 13 | Analytics section & charts | PASS | Visible, `Level 2 - Recruited Asset`, `1% (2/179)`, both canvases `420.8×220px`. |
| 14 | Dark/light theme toggle & persistence | PASS | Toggled `html.dark` off, persisted across reload, restored cleanly. |
| 15 | Bulk mark-all & reset | PASS | `179/179 (100%)` (`Omnipresent - The Watcher`) → reset to `0/179 (0%)`, persisted across reload. |
| 16 | Mobile filter drawer (`390x844`) | PASS | Floating button opened drawer; search/era/universe/format/unwatched synced with desktop; close worked. |

*Note on Check 15:* Direct `localStorage.getItem('watchedItems')` reading via `page.evaluate` is restricted in the browser tool sandbox; reset state persistence was verified via full page reload (`0/179`, `0` `.watched` cards).

---

## 12. Potential Future Architecture

For the upcoming to-do-list-focused redesign (while keeping the app lightweight and zero-backend):

- **Stable IDs & enriched schema (`data.js` or `data/catalog.json`):** Add immutable `id` slugs (e.g., `film-iron-man-2008`), canonical `phase`/`saga`, `runtimeMinutes` / `episodes`, `releaseDate`, `chronologyIndex`, and normalized `universeGroup` + `tags`.
- **Versioned persistence layer (`js/storage.js`):** Store `{ version: 2, completed: { [id]: { completedAt, notes? } }, queue: string[], preferences: {...}, customLists: {...} }` with `try/catch`, safe defaults, migration from legacy `watchedItems` (title → `id`), and JSON export/import.
- **Modular JS architecture (ES Modules):** Split into `catalog.js`, `store.js`, `filters.js`, `render.js`, `analytics.js`, and `app.js` — no framework required unless desired.
- **Single source of truth for filters:** One state object driving both desktop and mobile controls via a shared renderer instead of manual two-way DOM syncing.
- **Compiled CSS / offline-capable assets:** Replace Tailwind Play CDN with either compiled Tailwind CLI output or lightweight custom CSS, and vendor or gracefully fall back for Chart.js / confetti.

---

## 13. Recommended Redesign Considerations

1. **Purpose-built watch-task workflow:** Shift focus from a passive archive to an actionable queue — **"Up Next"**, **"Currently Watching"**, **"Completed"**, quick check-off, optional episode/season sub-checklists (especially for split shows like *Agents of S.H.I.E.L.D.* and *I Am Groot*), and personal watchlists (e.g., Essential MCU vs. Full Multiverse vs. X-Men Saga).
2. **Fix chronology grouping:** Sort by explicit `chronologyIndex` or group by era before sorting inside each era so dividers never split (`9` clean dividers max).
3. **Full mobile feature parity:** Expose sort order, reset filters, clear search, and bulk actions inside the mobile drawer (or a dedicated overflow menu), and give the drawer an opaque background with high contrast.
4. **Normalize search & typography:** Standardize apostrophes (`'` vs `’`), index `type` and tags in search, and safely escape or use `textContent` / DOM creation helpers everywhere.
5. **Accessibility baseline:** Proper `aria-pressed`, `aria-expanded`, `role="dialog"`, focus trap in drawer/modals, descriptive checkbox labels, and `prefers-reduced-motion` support.
6. **Asset hygiene:** Compress or remove the 11.5 MB `my_banner.jpg` and clean up unused images in `images/`.
7. **Backup & portability:** Provide one-click JSON export/import so users never lose progress when switching browsers or devices.
