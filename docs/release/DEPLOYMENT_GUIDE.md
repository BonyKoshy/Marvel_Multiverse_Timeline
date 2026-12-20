# Deployment Guide — Marvel Multiverse Viewing Tracker

**Package:** `marvel-multiverse-tracker@2.0.0-alpha.1`  
**Output Directory:** `dist/`  
**Hosting Model:** Static client-side Single Page Application (SPA) — no backend server or database required.

---

## 1. Prerequisites

- Node.js 20+ (tested in this environment with installed Node/npm toolchain)
- npm 10+

---

## 2. Environment Variables

No runtime secrets or backend API keys are required. See [.env.example](../../.env.example) for reference. All user data lives locally in the browser's IndexedDB (`marvel-multiverse-tracker` `v2`) with read-only legacy `localStorage` migration support.

---

## 3. Build & Local Verification

```bash
# Install dependencies cleanly from lockfile
npm ci

# Run automated tests, strict TypeScript typecheck, and ESLint
npm test
npm run typecheck
npm run lint

# Build optimized production bundle to dist/
npm run build

# Serve the production output locally (default http://localhost:4173/)
npm run preview
```

Expected build artifacts in `dist/`:
- `dist/index.html`
- `dist/_redirects` (copied from `public/_redirects` for SPA fallback routing)
- `dist/assets/*.js` (code-split chunks including `vendor-react`, `vendor-radix`, `vendor-data`, `catalog-data`, and lazy-loaded route chunks `TimelinePage`, `ExplorePage`, `FoundationStubPage`)
- `dist/assets/*.css` and self-hosted `@fontsource/inter` `.woff2`/`.woff` font files

Note: Legacy root assets under `images/` (`my_banner.jpg`, `Temporal_Loom.webp`, `coding.jpg`, `hud.avif`) are **not** imported or copied into `dist/`.

---

## 4. Static Hosting Configuration

Because the app uses HTML5 client-side routing (`BrowserRouter`), configure your static host to rewrite all unknown paths to `/index.html` with HTTP `200`:

### Netlify / Cloudflare Pages
Already configured via `public/_redirects`:
```text
/*    /index.html   200
```

### Vercel (`vercel.json` example, if deployed on Vercel)
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### Nginx
```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

### GitHub Pages
This app uses root-relative asset paths (`base: "/"`). If hosting under a subpath (`https://<user>.github.io/<repo>/`), set `base: "/<repo>/"` in `vite.config.ts` and configure SPA 404 fallback routing before building.

---

## 5. Recommended Security Headers

Serve `dist/` with HTTPS and standard static-app security headers:
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

Since `@fontsource/inter` is self-hosted and zero external CDNs are required at runtime, a strict CSP such as `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self';` is compatible with the built bundle.

---

## 6. Post-Deployment Verification Checklist

1. Load `/` and confirm Dashboard renders `179` catalog entries and `2 announced releases tracked (2027) →`.
2. Direct-load `/watchlist`, `/timeline`, and `/explore` (verify HTTP `200` SPA fallback, zero `404`).
3. Toggle watch status on an entry, reload the page, and confirm persistence in IndexedDB.
4. Confirm zero console errors, zero failed network requests, and proper rendering on both desktop and mobile viewports.

---

## 7. Rollback Procedure

Keep the previous `dist/` artifact or Git commit SHA (`e21b4e0` was the prior legacy Holo-Database baseline before the React/TypeScript rewrite). Because IndexedDB schema migrations (`v1 → v2`) and legacy `localStorage` migration are non-destructive, rolling back static assets does not wipe user `localStorage.watchedItems` data.
