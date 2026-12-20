# Catalog Metadata Audit — Marvel Multiverse Viewing Tracker

**Audit Date:** December 20, 2026  
**Authoritative Catalog Source:** `src/data/catalog.ts` (`src/data/entries/*.ts`), derived 1:1 from `data.js` (`179` entries)

---

## 1. Existing Catalog Inventory

| Metric | Value |
| --- | --- |
| Total canonical entries | `179` |
| Unique internal IDs (`id`) | `179` (`type-title` deterministic slugs, e.g. `film-iron-man`, `film-avengers-doomsday`) |
| Unique external IDs (`externalCatalogId`) | `179` (`mvm-001-eyes-of-wakanda` .. `mvm-179-logan`) |
| Eras | `9` (`Ancient` through `Multiverse Saga`) |
| Content types | `9` (`Film`: 79, `TV Series`: 47, `Comic`: 24, `Short`: 9, `Animated Series`: 8, `Digital`: 5, `Special`: 3, `Animated Film`: 2, `Animated Short`: 2) |
| Universes | `23` |
| Chronological order range | `10` – `1790` (`chronologyOrder`, strictly monotonic in `data.js` order) |

---

## 2. Release Metadata Schema Integration Mapping

Existing `CatalogEntry` properties are reused wherever equivalent fields already exist:

| Supplied Field | Existing Catalog Property | Integration Mapping & Precision Rule |
| --- | --- | --- |
| `catalogId` (`mvm-...`) | *(new optional)* `externalCatalogId` | Preserved for traceability; existing `id` remains unchanged. |
| `originalOrder` (`1..179`) | `chronologyOrder` (`10..1790`) | Cross-checked 1:1 (`originalOrder * 10 === chronologyOrder`). |
| `title` | `title` | Preserved verbatim (`0` conflicts). |
| `chronologicalTimeframe` | `yearLabel` | Preserved verbatim as in-universe timeframe (`0` conflicts). |
| `contentType` | `type` | Preserved verbatim (`0` conflicts). |
| `releaseDate` | `releaseDate` | ISO 8601 string matching `releaseDateType` (`YYYY-MM-DD` \| `YYYY-MM` \| `YYYY` \| `null`). |
| `releaseDateType` | *(new)* `releaseDateType` | `"exact"` (`173`), `"month"` (`6`), `"year"` (`0`), `"unknown"` (`0`). |
| `releaseYear` | `releaseYear` | Derived 4-digit year (`1992`–`2027`) matching `releaseDate`. |
| `releaseRegion` | *(new)* `releaseRegion` | `"US"` across all 179 entries (nullable in schema). |
| `releaseType` | *(new)* `releaseType` | `"theatrical"` \| `"streaming"` \| `"television"` \| `"digital"` \| `"home_media"` \| `"print_comic"` \| `"digital_comic"` \| `"special"` \| `"other"` \| `null`. |
| `releaseDateSource` | *(new)* `releaseDateSource` | Primary attribution string (`string \| null`). |
| `secondarySource` | *(new)* `secondarySource` | Secondary cross-check attribution (`string \| null`). |
| `sourceUrl` | *(new)* `sourceUrl` | `null` when only descriptive attribution was provided (never fabricated). |
| `verificationStatus` | *(new)* `verificationStatus` | `"verified"` (`172`), `"estimated"` (`5`), `"announced"` (`2`). |
| `researchNotes` | *(new)* `researchNotes` | Preserved verbatim research note per entry. |

---

## 3. Release Order vs. Chronological Order Separation

| Dimension | Chronological Order | Original Release Order |
| --- | --- | --- |
| Primary Field | `chronologyOrder` (`10..1790`) & `startYear` (`-1260..2029`) | `releaseDate` (`1992-10-31` .. `2027-12-17`) |
| Earliest Entry | `Eyes of Wakanda` (`1260 BC–1896 AD`) | `X-Men: The Animated Series` (`1992-10-31`) |
| Latest Entry | `Logan` (`2029` in-universe) | `Avengers: Secret Wars` (`2027-12-17`) |
| Tie-Breaking | Unique `chronologyOrder` | `chronologyOrder` (via `originalOrder`) |
| Purpose | Story-order watching & 9-era Timeline | Historical release order (`release-asc` / `release-desc`) |

---

## 4. Entries Requiring Ongoing Live Verification

- **Estimated Month-Only Comics (`5`):** `Captain America: First Vengeance` (`2011-02`), `Fury’s Big Week` (`2012-02`), `Ultron Prelude – This Scepter’d Isle` (`2015-02`), `Ant-Man: Scott Lang Small Time` (`2015-03`), `Civil War Prelude – Crossroads` (`2016-02`).
- **Released 2026 Phase Six Slate (`6`, updated Dec 20, 2026):** `Wonder Man` (`2026-01-27`), `Daredevil: Born Again (Season 2)` (`2026-03-24`), `The Punisher: One Last Kill` (`2026-05-12`), `Spider-Man: Brand New Day` (`2026-07-31`), `VisionQuest` (`2026-10-13`), `Avengers: Doomsday` (`2026-12-18`) — all promoted to `exact`, `verified`, `released` per user-supplied December 2026 slate update.
- **Announced Upcoming 2027 Titles (`2`):** `Daredevil: Born Again (Season 3)` (`2027-03`, month precision, placed before *Avengers: Doomsday* in story chronology at `chronologyOrder: 1760`) and `Avengers: Secret Wars` (`2027-12-17`, exact).
- **Multi-Season Composite Entry Note:** `Your Friendly Neighborhood Spider-Man (S1–S2)` uses Season 1 premiere `2025-01-29`; Season 2 premiere remains pending live confirmation per `researchNotes`.
- **Unpopulated Optional Fields (Preserved as `null`):** `description`, `phase`, `saga`, `totalEpisodes`, `runtimeMinutes`, `posterUrl`, `sourceUrl`.
