# Marvel Multiverse Viewing Tracker

A local-first, productivity-oriented React + TypeScript application for tracking viewing progress across **179 canonical Marvel entries** (films, television series, animated series, shorts, specials, digital series, and tie-in comics), enriched with verified US release-date metadata.

---

## Features

- **Dashboard (`/`)** — Real-time completion overview (`Total Catalog`, `Watched`, `Remaining`, `In Progress`, percentage progress bar), pinned queue, Continue Watching, Recently Watched, Up Next in Chronology, upcoming announced releases spotlight (`2` remaining 2027 titles), and 9-era progress breakdown.
- **Watchlist & Complete Catalog (`/watchlist`)** — Displays all **179 entries** with three layout modes (`list`, `compact`, `detailed`), normalized instant search, multi-criteria filters (Watch Status, Era, Universe, In-Universe Decade, Media Format multi-select, Favorites Only, Release Status including `All Upcoming / Announced`), 8 sorting modes, bulk actions with confirmation modals, and responsive mobile/tablet Filter & Sort drawer.
- **Chronological Timeline (`/timeline`)** — Groups entries into **9 canonical non-splitting Eras** (`Ancient` through `Multiverse Saga`) or Release Years with completion bars, preserving story chronology (`chronologyOrder`) independently from release order. *Logan* is positioned directly before *Deadpool & Wolverine* (`#151`, `chronologyOrder: 1505`).
- **Explore Canon (`/explore`)** — Browse by 9 Canonical Eras, 23 Universes, 9 Media Formats, and quick presets.
- **Content Detail Drawer (`DetailDrawer`)** — Watch Status (`not_started` / `in_progress` / `completed`), Watch Date editor, Episode/Unit Progress note, 1–5 Star Rating, Favorite toggle, Watch-Later Queue pin, Personal Notes, and structured Release Metadata with safe `http:`/`https:` `sourceUrl` handling.
- **Theme System & Accessibility** — Light, dark, and system themes using WCAG 2.2 AA-tuned CSS tokens (`Inter` self-hosted via `@fontsource/inter`), 44px mobile touch targets, semantic accordion headings, and reduced-motion support.
- **Local-First Persistence & Migration** — Authoritative IndexedDB storage (`marvel-multiverse-tracker`, Dexie `v2`) across `progress`, `customEntries`, append-only `viewingEvents`, `queue`, `preferences`, and `meta`. Automatically migrates legacy `localStorage.watchedItems` and `color-theme` idempotently without deleting legacy keys. Supports versioned JSON backups (`v3` export with FNV-1a integrity digest, `v2`/`v3` import).
- **Known Stubbed Routes:** `/statistics` and `/settings` currently render `FoundationStubPage` placeholders while underlying Dexie data, event logging, custom-entry CRUD, and backup APIs exist in `src/db/`.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| UI & Routing | React 19, TypeScript (strict), React Router DOM v7 |
| Styling & Components | Tailwind CSS v3, CSS design tokens, Radix UI primitives, Lucide React |
| Client UI State | Zustand v5 |
| Persistence & Validation | Dexie v4 (IndexedDB) + Zod v4 |
| Build & Tooling | Vite v6, ESLint, Prettier |

---

## Directory Structure

```text
MCU/
├── public/                        # Static SPA redirects (_redirects) and favicon
├── src/
│   ├── app/                       # App providers, router, CatalogDataProvider, ThemeProvider
│   ├── components/
│   │   ├── cards/                 # ContentCard (list/compact/detailed) & format visuals
│   │   ├── drawers/               # DetailDrawer & CommandSearch
│   │   ├── feedback/              # ConfirmDialog modal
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
│   ├── domain/                    # Pure selectors, normalization, enrichment helpers
│   ├── features/                  # Dashboard, Watchlist, Timeline, Explore, Stub
│   ├── store/                     # Zustand stores (useFilterStore, useUiStore)
│   ├── styles/                    # Design tokens (tokens.css) & Tailwind entry (globals.css)
│   └── types/                     # Strict domain/UI/backup/progress interfaces
├── index.html                     # Vite SPA entry point
├── package.json
└── README.md
```

---

## Commands

```bash
# Install dependencies
npm ci

# Start local development server
npm run dev

# Strict TypeScript check & lint
npm run typecheck
npm run lint

# Build production bundle to dist/ and preview locally
npm run build
npm run preview
```

---

## Deployment

This app builds to a static client-side Single Page Application (SPA) in `dist/` with no backend or runtime secrets required (see `.env.example`).

- **Netlify / Cloudflare Pages:** SPA fallback is already included via `public/_redirects` (`/* /index.html 200`).
- **Vercel / Nginx:** Rewrite unknown paths to `/index.html` with HTTP `200`.
- **GitHub Pages (subpath):** Set `base: "/<repo>/"` in `vite.config.ts` and configure SPA 404 fallback routing.

---

## Dataset Summary

- **`179` canonical entries** across `9` Eras, `9` Media Formats, and `23` Universes.
- Story chronology (`chronologyOrder`: `10..1780`) is strictly independent from real-world release order (`1992-10-31` through `2027-12-17`).
- Release metadata: `173` exact / `6` month-only / `0` year-only; `172` verified / `5` estimated / `2` announced; `177` released / `2` confirmed upcoming (`Daredevil: Born Again (Season 3)` `2027-03`, `Avengers: Secret Wars` `2027-12-17`).
- *Daredevil: Born Again (Season 3)* remains positioned before *Avengers: Doomsday* in story chronology (`1760 < 1770`). *Avengers: Doomsday* (`2026-12-18`) is a standard released catalog entry with zero promotional overlays.
