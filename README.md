# Marvel Multiverse Viewing Tracker

A local-first, productivity-oriented React + TypeScript application for tracking viewing progress across **179 canonical Marvel entries** (films, television series, animated series, shorts, specials, digital series, and tie-in comics), enriched with verified US release-date metadata.

---

## Current Features (Phases 2–13)

- **Dashboard (`/`)** — Real-time completion overview (`Total Catalog`, `Watched`, `Remaining`, `In Progress`, percentage progress bar), pinned queue, Continue Watching, Recently Watched, Up Next in Chronology, upcoming announced releases spotlight (dynamically displaying the 2 remaining 2027 titles), and 9-era progress breakdown.
- **Watchlist & Complete Catalog (`/watchlist`)** — Displays all **179 entries** with three layout modes (`list`, `compact`, `detailed`), normalized instant search (`title`, `yearLabel`, `universe`, `eraLabel`, `type`, `legacyTitles`, `tags`), multi-criteria filters (Watch Status, Era, Universe, In-Universe Decade, Media Format multi-select, Favorites Only, Release Status including composite `All Upcoming / Announced`), 8 sorting modes (`chronology-asc`/`desc`, `release-asc`/`desc`, `title-asc`/`desc`, `watched-recent`, `status`), bulk actions with confirmation modals, and responsive mobile/tablet Filter & Sort drawer.
- **Chronological Timeline (`/timeline`)** — Groups filtered entries into their **9 canonical non-splitting Eras** (`Ancient` through `Multiverse Saga`) or Release Years with accurate per-group completion bars and span labels, preserving story chronology (`chronologyOrder`) independently from release order. *Logan* is placed directly before *Deadpool & Wolverine* (`#151`, `chronologyOrder: 1505`).
- **Explore Canon (`/explore`)** — Discovery hub for browsing by 9 Canonical Eras, 23 Universes, 9 Media Formats, and quick presets (e.g., Unwatched, Announced Releases, Favorites).
- **Content Detail Drawer (`DetailDrawer`)** — Full inspection and tracking per entry: Watch Status (`not_started` / `in_progress` / `completed`), Watch Date editor, Episode/Unit Progress note, 1–5 Star Rating, Favorite toggle, Watch-Later Queue pin, Personal Notes, and structured Release Metadata (`releaseDate`, precision badge, medium, region, verification status, safe `http:`/`https:` source URL guard, primary/secondary source attribution, and research notes).
- **Theme System & Accessibility** — Light, dark, and system themes using WCAG 2.2 AA-tuned CSS custom property tokens (`Inter` self-hosted font via `@fontsource/inter`), 44px mobile touch targets, semantic accordion headings, and reduced-motion support.
- **Persistence, Migration & Backup Engine** — Authoritative IndexedDB storage (`marvel-multiverse-tracker`, Dexie `v2`) across `progress`, `customEntries`, append-only `viewingEvents`, `queue`, `preferences`, and `meta`. Automatically migrates legacy `localStorage` `watchedItems` and `color-theme` idempotently without deleting legacy keys. Supports versioned JSON backups (`v3` export with FNV-1a integrity digest, `v2`/`v3` import, dry-run preview, field-preserving merge).
- **Known Stubbed Routes (Documented Limitations):** `/statistics` (Phase 6 charts UI) and `/settings` (backup/export/preferences UI) currently render `FoundationStubPage` placeholders while underlying Dexie data, event logging, custom-entry CRUD, and backup APIs are implemented and tested in `src/db/`.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| UI & Routing | React 19, TypeScript (strict), React Router DOM v7 |
| Styling & Components | Tailwind CSS v3, CSS design tokens, Radix UI primitives, Lucide React |
| Client UI State | Zustand v5 (`useFilterStore`, `useUiStore`) |
| Persistence & Validation | Dexie (IndexedDB wrapper) + Zod v4 (`CatalogEntrySchema`, `BackupPayloadSchema`, `SuppliedReleaseRecordSchema`) |
| Tooling & Tests | Vite v6, ESLint, Prettier, Vitest + Testing Library + `fake-indexeddb` |

---

## Directory Structure

```text
MCU/
├── docs/                          # Organized specs, phase reports, and release docs (see docs/README.md)
│   ├── specs/                     # Product, design, UX, architecture & migration specs
│   ├── phases/                    # Phase 0–12 audits and implementation reports
│   └── release/                   # Deployment guide, Phase 13–14 & final completion reports
├── public/                        # Static SPA redirects and favicon
├── src/
│   ├── app/                       # App providers, router, CatalogDataProvider, ThemeProvider
│   ├── components/
│   │   ├── cards/                 # ContentCard (list/compact/detailed) & format visuals
│   │   ├── drawers/               # DetailDrawer with metadata & progress editor
│   │   ├── feedback/              # ConfirmDialog confirmation modal
│   │   ├── filters/               # CatalogToolbar, FilterSheet, ActiveFilterChips
│   │   ├── layout/                # AppShell, Sidebar, TopBar, BottomNav, nav config
│   │   └── ui/                    # Reusable Radix/tokenized UI primitives
│   ├── data/
│   │   ├── catalog.ts             # Frozen 179-entry catalog + lookup maps + validation
│   │   ├── eras.ts                # 9 canonical Eras
│   │   ├── universes.ts           # 23 Universe definitions & groups
│   │   ├── schemas.ts             # Zod domain & precision-aware release date schemas
│   │   └── entries/               # 5 split chronological catalog data modules (179 total)
│   ├── db/                        # Dexie v2 DB, migrations, repositories, backup v3, legacy migration
│   ├── domain/                    # Pure selectors, lookup normalization, CSV/JSON enrichment
│   ├── features/                  # DashboardPage, WatchlistPage, TimelinePage, ExplorePage, Stub
│   ├── store/                     # Zustand stores (useFilterStore, useUiStore)
│   ├── styles/                    # Design tokens (`tokens.css`) & Tailwind entry (`globals.css`)
│   └── types/                     # Strict domain/UI/backup/progress interfaces
├── scripts/                       # Legacy conversion & release metadata enrichment scripts
├── tests/                         # Vitest unit, DB, migration, backup, enrichment & UI integration tests
├── data.js                        # Preserved legacy baseline dataset (179 entries)
└── README.md                      # Project overview & quick start
```

---

## Development & Verification Commands

```bash
# Start local development server
npm run dev

# Run automated test suite (Vitest)
npm test

# Run strict TypeScript typecheck and ESLint
npm run typecheck
npm run lint

# Build production bundle to dist/ and preview locally
npm run build
npm run preview
```

---

## Dataset & Persistence

- **Catalog (`179` canonical entries):** Immutable metadata separated from user state, covering `9` Eras, `9` Media Formats, and `23` Universes, with `chronologyOrder` (`10..1780`) kept strictly independent from real-world release order (`1992-10-31` through `2027-12-17`: `173` exact dates, `6` month-only, `0` year-only; `172` verified, `5` estimated, `2` announced; `177` released, `2` confirmed upcoming). *Daredevil: Born Again (Season 3)* remains positioned before *Avengers: Doomsday* in story chronology (`1760 < 1770`). `Avengers: Doomsday` remains a standard released catalog entry (`id: "film-avengers-doomsday"`, `releaseDate: "2026-12-18"`, `verificationStatus: "verified"`).
- **Persistence (`IndexedDB` via Dexie v2):** Database `marvel-multiverse-tracker` (`v2`) is the single authoritative store across `progress`, `customEntries`, append-only `viewingEvents`, `queue`, `preferences`, and `meta`. Legacy `localStorage.watchedItems` and `color-theme` remain read-only/untouched and auto-migrate idempotently; versioned JSON backups (`v3` export, `v2`/`v3` import) include integrity digests and field-preserving merges.

---

## Deployment

This app is a static client-side Single Page Application (SPA) built to `dist/` with `npm run build` (`vite build`). Route-level code splitting is enabled for `/timeline`, `/explore`, and `/statistics`/`/settings` stubs. See [DEPLOYMENT_GUIDE.md](docs/release/DEPLOYMENT_GUIDE.md) for hosting instructions, SPA rewrite rules (`public/_redirects`), and verification steps. Full project documentation is indexed in [docs/README.md](docs/README.md).
