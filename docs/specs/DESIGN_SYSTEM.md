# Design System — Marvel Multiverse Viewing Tracker

**Phase:** 1 (Planning & Specification — No Implementation)  
**Design Direction:** Calm, Minimal, Neutral Productivity Interface  
**Inspiration:** Linear, Todoist, Things 3, Notion, Trakt (clean utility density without HUD clutter)

---

## 1. Visual Identity

- **Personality:** Organized, quiet, legible, trustworthy, and lightly branded.
- **What changes from Phase 0:**
  - Retire `Orbitron` and `Rajdhani` display/tech fonts → adopt **`Inter`** as the single primary UI family for clean readability at all sizes.
  - Retire glowing neon emerald borders, radar/grid backgrounds (`#background-pattern`), heavy `backdrop-blur` glass panels, and text-shadow effects.
  - Replace aggressive emerald-everywhere styling with **neutral zinc/slate surfaces** and a **single restrained accent color** (subtle Crimson-Red or Muted Indigo-Blue — see Section 2).
- **Accent choice rationale:**
  - A muted **Marvel-nod crimson** (`#DC2626` light / `#EF4444` dark) kept strictly under ~5% surface area (primary CTAs, active nav indicator, progress fill, focus rings) nods gently to Marvel without turning the app into a promotional poster.
  - **Alternative option (documented for confirmation):** Neutral **Slate/Indigo** (`#4F46E5` light / `#6366F1` dark) if the user prefers an even more neutral productivity palette, or **Restrained Emerald** (`#059669` light / `#10B981` dark) for continuity with Phase 0. The token architecture isolates the accent under `--accent-*` so switching requires changing only 4 CSS lines.

---

## 2. Color Palette & Theme Tokens

Both themes share identical hierarchy and semantics — surface elevation comes from **subtle contrast + 1px borders**, not shadows or glow.

### 2.1 Light Theme (`:root` / `[data-theme="light"]`)

```css
/* Surfaces */
--bg-canvas:          #F8FAFC;  /* Page background (Slate 50) */
--bg-surface:         #FFFFFF;  /* Cards, sidebar, header, sheets */
--bg-surface-subtle:  #F1F5F9;  /* Hover rows, muted containers, table headers (Slate 100) */
--bg-surface-elevated:#FFFFFF;  /* Dialogs, popovers, drawers */
--bg-overlay:         rgba(15, 23, 42, 0.45); /* Backdrop scrim */

/* Borders */
--border-subtle:      #E2E8F0;  /* Hairline dividers, card borders (Slate 200) */
--border-default:     #CBD5E1;  /* Inputs, interactive control borders (Slate 300) */
--border-strong:      #94A3B8;  /* Hover input border (Slate 400) */

/* Text */
--text-primary:       #0F172A;  /* Titles, primary content (Slate 900) — contrast 17.4:1 on white */
--text-secondary:     #475569;  /* Metadata, descriptions (Slate 600) — contrast 7.0:1 on white */
--text-muted:         #64748B;  /* Labels, placeholders (Slate 500) — contrast 4.8:1 on white */
--text-disabled:      #94A3B8;  /* Completed title strikethrough / disabled (Slate 400) */

/* Accent (Restrained Crimson — Primary Proposal) */
--accent-primary:     #C81E1E;  /* Primary buttons, active borders (contrast 5.8:1 on white) */
--accent-hover:       #A51818;
--accent-subtle:      #FEF2F2;  /* Soft active nav/chip tint */
--accent-text:        #FFFFFF;  /* Text on solid accent buttons */
--focus-ring:         #DC2626;

/* Semantic Status */
--status-complete-bg:     #ECFDF5;
--status-complete-text:   #047857;  /* Contrast 5.4:1 */
--status-complete-border: #A7F3D0;

--status-progress-bg:     #EFF6FF;
--status-progress-text:   #1D4ED8;  /* Contrast 6.2:1 */
--status-progress-border: #BFDBFE;

--status-upcoming-bg:     #FFFBEB;
--status-upcoming-text:   #B45309;  /* Contrast 4.9:1 */
--status-upcoming-border: #FDE68A;

--status-announced-bg:    #F1F5F9;
--status-announced-text:  #475569;
--status-announced-border:#CBD5E1;

--status-danger:          #B91C1C;
--status-danger-subtle:   #FEF2F2;
```

### 2.2 Dark Theme (`.dark` / `[data-theme="dark"]`)

```css
/* Surfaces */
--bg-canvas:          #0B0D12;  /* Neutral deep charcoal (not pure black) */
--bg-surface:         #12151C;  /* Cards, sidebar, header */
--bg-surface-subtle:  #191D26;  /* Hover rows, muted inputs, chip backgrounds */
--bg-surface-elevated:#1A1F2A;  /* Dialogs, popovers, mobile drawers (100% opaque!) */
--bg-overlay:         rgba(0, 0, 0, 0.65);

/* Borders */
--border-subtle:      #232836;  /* Clean hairline separation */
--border-default:     #2F3647;  /* Inputs, dropdowns */
--border-strong:      #465066;  /* Hover interactive borders */

/* Text */
--text-primary:       #F1F5F9;  /* Contrast 15.8:1 on #12151C */
--text-secondary:     #9CA3AF;  /* Contrast 6.7:1 on #12151C */
--text-muted:         #7B8494;  /* Contrast 4.5:1+ on #12151C */
--text-disabled:      #555E6E;  /* Completed dimmed text */

/* Accent (Restrained Crimson — tuned for dark surfaces) */
--accent-primary:     #E03131;
--accent-hover:       #EF4444;
--accent-subtle:      rgba(224, 49, 49, 0.14);
--accent-text:        #FFFFFF;
--focus-ring:         #F87171;

/* Semantic Status */
--status-complete-bg:     rgba(16, 185, 129, 0.14);
--status-complete-text:   #34D399;
--status-complete-border: rgba(16, 185, 129, 0.30);

--status-progress-bg:     rgba(59, 130, 246, 0.14);
--status-progress-text:   #60A5FA;
--status-progress-border: rgba(59, 130, 246, 0.30);

--status-upcoming-bg:     rgba(245, 158, 11, 0.14);
--status-upcoming-text:   #FBBF24;
--status-upcoming-border: rgba(245, 158, 11, 0.30);

--status-announced-bg:    rgba(148, 163, 184, 0.12);
--status-announced-text:  #94A3B8;
--status-announced-border:rgba(148, 163, 184, 0.25);

--status-danger:          #F87171;
--status-danger-subtle:   rgba(239, 68, 68, 0.14);
```

### 2.3 Media Format Badge Tints (Subtle, Low-Saturation)
Keep badges mostly neutral so screens stay calm. Format distinction relies primarily on **Lucide icon + label**, with optional faint tinting:
- `Film`: Neutral slate + `Film` icon
- `TV Series`: Soft blue tint + `Tv` icon
- `Animated Series` / `Animated Film` / `Animated Short`: Soft violet tint + `Sparkles` icon
- `Short`: Soft teal tint + `Clock` icon
- `Special`: Soft amber tint + `Star` icon
- `Digital`: Soft cyan tint + `MonitorPlay` icon
- `Comic`: Soft rose tint + `BookOpen` icon

### 2.4 Data Visualization Palette (Recharts)
Ordered, colorblind-friendly palette distinct from status colors:
- Primary series (completed / main): `--accent-primary` or `#2563EB` (blue) / `#10B981` (emerald for completed vs. `#334155`/`#CBD5E1` for remaining).
- Categorical (up to 9 formats): `#3B82F6`, `#10B981`, `#8B5CF6`, `#F59E0B`, `#06B6D4`, `#EC4899`, `#6366F1`, `#84CC16`, `#64748B`.

---

## 3. Typography

- **Primary Family:** `"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (bundled locally via `@fontsource/inter` or loaded once via `<link>` — never duplicated!).
- **Monospace Family (optional for IDs/JSON preview in Settings):** `ui-monospace, SFMono-Regular, Menlo, monospace`.
- **Numeric Treatment:** `font-variant-numeric: tabular-nums` on **all** counts, percentages, years, progress ratios, and chart axes so numbers align vertically and never jitter on updates.

| Token | Size | Line Height | Weight | Tracking | Usage |
| --- | --- | --- | --- | --- | --- |
| `--text-display` | `28px` (`1.75rem`) | `1.2` | `700` | `-0.025em` | Primary KPI stat numbers on Dashboard/Stats |
| `--text-page-title` | `22px` (`1.375rem`) | `1.3` | `600` | `-0.02em` | Top page headings (`Watchlist`, `Timeline`) |
| `--text-section-title` | `15px` (`0.9375rem`) | `1.4` | `600` | `-0.01em` | Section headers, Era divider titles, Drawer titles |
| `--text-card-title` | `14px` (`0.875rem`) | `1.4` | `600` | `-0.005em` | Entry titles in list/compact cards (`15px` in detailed) |
| `--text-body` | `14px` (`0.875rem`) | `1.5` | `400` | `0` | Descriptions, notes, empty state copy, settings text |
| `--text-meta` | `12px` (`0.75rem`) | `1.4` | `500` | `0.01em` | Year, universe, format metadata, breadcrumbs |
| `--text-label` | `11px` (`0.6875rem`) | `1.3` | `600` | `0.04em` | Uppercase form section labels, badges, nav counts |
| `--text-numeric` | `13px` (`0.8125rem`) | `1.2` | `600` | `0` | Progress ratios (`42 / 179`), percentages (`23%`) |

---

## 4. Spacing, Layout Grid & Radius

### 4.1 Spacing Scale (4px Base Grid)
`4px` (`1`) · `8px` (`2`) · `12px` (`3`) · `16px` (`4`) · `20px` (`5`) · `24px` (`6`) · `32px` (`8`) · `40px` (`10`) · `48px` (`12`) · `64px` (`16`)

### 4.2 Layout Dimensions
| Token | Value | Notes |
| --- | --- | --- |
| Sidebar width (Desktop) | `240px` | Fixed left rail (`>= 1024px`) |
| Sidebar width (Tablet collapsed) | `64px` | Icon-only rail with tooltips (`768px–1023px`) |
| Top bar height | `56px` | Compact sticky header (`52px` mobile) |
| Bottom nav height (Mobile) | `64px` + `env(safe-area-inset-bottom)` | Fixed bottom bar (`< 768px`) |
| Max content width | `1200px` | Centered inside main viewport with `24px–32px` padding (`16px` mobile) |
| Detail Drawer width | `420px` (desktop/tablet) | Full-height right slide-over; bottom sheet (`max-h: 90vh`) on mobile |
| Filter Drawer width | `320px` (tablet) / bottom sheet (mobile) | Opaque `--bg-surface-elevated` |

### 4.3 Border Radius (Restrained & Consistent)
| Token | Value | Usage |
| --- | --- | --- |
| `--radius-sm` | `6px` | Checkboxes, small badges, filter chips, kbd hints |
| `--radius-md` | `8px` | Buttons, inputs, selects, nav items, toasts |
| `--radius-lg` | `10px` | Content cards, KPI panels, chart containers |
| `--radius-xl` | `14px` | Dialogs, bottom sheets (top corners on mobile) |
| `--radius-full` | `9999px` | Progress bars, avatar/icon circles, dot indicators |

### 4.4 Borders & Elevation
- **Default card:** `1px solid var(--border-subtle)`, `box-shadow: none` (light mode optional `0 1px 2px rgba(15, 23, 42, 0.04)`).
- **Hover card:** `border-color: var(--border-default)`, subtle background shift `--bg-surface-subtle` (no `translateY` bounce or colored glow).
- **Popover / Dropdown / Toast:** `1px solid var(--border-default)`, `box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12)` (light) / `0 8px 24px rgba(0, 0, 0, 0.45)` (dark).
- **Modal / Drawer:** `1px solid var(--border-subtle)`, `box-shadow: 0 16px 40px rgba(0, 0, 0, 0.22)` (light) / `0 16px 48px rgba(0, 0, 0, 0.6)` (dark). **Always 100% opaque surface background.**

---

## 5. Component Specifications

### 5.1 Buttons
- **Sizes:** `sm` (`h-8` / `32px`, `px-3`, `text-xs`), `md` (`h-9` / `36px`, `px-4`, `text-sm`), `lg` (`h-10` / `40px`, `px-5`, `text-sm`). Touch targets on mobile `< 768px` enforce minimum `40px–44px` hit area.
- **Variants:**
  - `primary`: `--accent-primary` bg, `--accent-text`, hover `--accent-hover`.
  - `secondary`: `--bg-surface` bg, `1px solid var(--border-default)`, `--text-primary`, hover `--bg-surface-subtle`.
  - `ghost`: transparent bg, `--text-secondary`, hover `--bg-surface-subtle` + `--text-primary`.
  - `destructive`: `--status-danger` text/bg (used only inside Reset/Delete confirmation dialogs).
- **Icon buttons:** Square `36px × 36px` (`40px × 40px` mobile), rounded `--radius-md`, always include `aria-label` + tooltip on desktop.

### 5.2 Completion Checkbox (Core Interaction)
- **Visual box:** `20px × 20px` rounded `--radius-sm`, `1.5px solid var(--border-default)`.
- **Hit target:** Minimum `40px × 40px` transparent padded click/tap area around the box (`44px` on mobile) so rapid check-off never mis-clicks into the Detail Drawer.
- **States:**
  - `not_started`: empty box, hover border `--accent-primary` + subtle tint.
  - `in_progress`: blue-tinted border + centered horizontal dash / partial ring icon (`Minus` or custom SVG).
  - `completed`: solid `--status-complete-text` (emerald) fill, crisp white checkmark icon.
- **Labeling:** Always bound to `aria-label="Mark [Title] as watched"` (or `"Mark [Title] as unwatched"`).

### 5.3 Form Controls (Inputs, Selects, Filter Chips)
- **Inputs / Selects:** Height `36px` desktop (`40px` mobile), `--bg-surface`, `1px solid var(--border-default)`, `--radius-md`, `px-3`, placeholder `--text-muted`.
- **Filter Chips:** Height `28px`–`32px`, `--radius-sm`, `1px solid var(--border-subtle)`, active state uses `--accent-subtle` bg + `--accent-primary` border/text + `aria-pressed="true"`.
- **Removable Active Filter Chip:** Shows label + `×` dismiss icon button.

### 5.4 Navigation Items
- Height `36px` (`px-3`), `--radius-md`, `gap-2.5`, Lucide icon `18px` (`strokeWidth={1.75}`), optional right-aligned numeric count badge (`--text-muted`, `tabular-nums`).
- Active state: `--bg-surface-subtle` bg + `--text-primary` (`font-medium`) + subtle `3px` left accent bar or tinted icon (`--accent-primary`).

### 5.5 Cards
- **List row card (default Watchlist):** Compact `min-h-[56px]`, horizontal flex layout, `px-3 py-2.5` (mobile `py-3`), single hairline divider or `gap-1.5` cards.
- **Compact grid card:** Vertical flex, `p-3.5`, supports 2 cols (tablet) / 3–4 cols (desktop), subtle poster placeholder or clean typography-only top.
- **Detailed grid card:** `p-4`, `2:3` poster slot (optional, graceful fallback), metadata grid, status pill, quick action row.
- **Completed visual treatment:** Subtle `--text-disabled` strikethrough title + neutral checked icon — **no heavy `opacity: 0.55` that destroys text contrast!** Keep metadata contrast readable (`>= 4.5:1` or softened to `--text-muted`).

### 5.6 Progress Bars & Status Badges
- **Progress bar:** `6px` height (`8px` on main Dashboard bar), `--radius-full`, track `--bg-surface-subtle`, fill `--accent-primary` (or emerald at `100%`). Always accompanied by adjacent text readout (`tabular-nums`).
- **Status badge:** `h-5` (`20px`), `px-2`, `--radius-sm`, `11px` medium text, semantic bg/text/border tokens.

### 5.7 Dialogs, Drawers, Toasts & Empty States
- **Dialogs:** Centered card, `max-w-[440px]`, opaque `--bg-surface-elevated`, `p-6`, `role="dialog"`, `aria-modal="true"`, focus trapped, `Escape` closes.
- **Drawers:** Slide-in right sheet (desktop/tablet) or bottom sheet (mobile with drag indicator). Opaque background, independent scroll, sticky header and optional sticky footer actions.
- **Toasts:** Bottom-right (desktop) / above bottom nav (mobile), `max-w-[380px]`, concise 1-line message + optional **Undo** button, auto-dismiss after `5000ms` (paused on hover/focus), `aria-live="polite"`.
- **Empty states:** Centered within content container, muted `32px` Lucide icon, concise heading, 1-line explanation, 1 primary recovery button (e.g., `Reset Filters`).

### 5.8 Interaction States Matrix
| State | Visual Specification |
| --- | --- |
| **Default** | Clean border `--border-subtle`, crisp text |
| **Hover** | Background `--bg-surface-subtle` or border `--border-default` (`150ms ease`) |
| **Focus Visible** | `2px solid var(--focus-ring)` with `2px` offset (`--bg-canvas`) — never `outline: none` without replacement |
| **Active / Pressed** | Subtle scale `0.98` (buttons) or `--bg-surface-subtle` shift |
| **Disabled** | `opacity: 0.5`, `cursor: not-allowed` |

---

## 6. Motion & Reduced Motion

- Motion is **functional and restrained**: `150ms` hover/color fades, `200ms` drawer/dialog transitions (`ease-out`), `250ms` progress bar width transitions.
- **No** floating cards, scanlines, blinking beacons, auto-opening popups, or continuous looping animations.
- Wrap non-essential transitions and Motion animations inside `<MotionConfig reducedMotion="user">` and `@media (prefers-reduced-motion: reduce)`.
- Confetti from Phase 0 is **disabled by default** in favor of clean toast feedback, with an optional toggle in Settings (`Celebration effects: Off / Subtle`).

---

## 7. Responsive Breakpoints

| Breakpoint | Width | Layout Behavior |
| --- | --- | --- |
| Mobile (`xs` / default) | `0px – 639px` | Single column, top bar (`52px`), bottom tab bar (`64px`), bottom-sheet drawers |
| Large Mobile / Small Tablet (`sm`) | `640px – 767px` | Single/2-col compact cards where appropriate, bottom tab bar |
| Tablet (`md`) | `768px – 1023px` | Collapsed icon sidebar (`64px`), 2-col grids, right-side filter/detail drawers |
| Desktop (`lg`) | `1024px – 1279px` | Expanded sidebar (`240px`), inline filter toolbar, 3-col grids |
| Wide Desktop (`xl`) | `>= 1280px` | Expanded sidebar (`240px`), max-width `1200px` centered canvas, optional dashboard 2-col split |

---

## 8. Accessibility Requirements

- **WCAG 2.1 AA contrast** verified for every token pair in both light and dark themes.
- **Keyboard shortcuts (documented & non-conflicting):**
  - `/` or `Cmd/Ctrl + K`: Focus search / open quick-jump command search.
  - `Escape`: Close open drawer, dialog, or popover.
  - `Space` / `Enter` on checkbox: Toggle completion.
- **Screen readers:** Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), single `<h1>` per view, `aria-live="polite"` toast and result-count announcements, `aria-expanded` / `aria-pressed` / `aria-current="page"`.
- **Touch targets:** Minimum `40px × 40px` (`44px × 44px` preferred) on primary mobile controls and checkboxes.
