# AI Studio → Codex Handoff Notes

**Date:** December 18, 2026  
**Scope:** Home Screen redesign, production build size reduction (341 MB → 123 MB), bundle/PWA hygiene, and operational guardrails for future Codex sessions.

---

## 1. Summary of Changes Made & Rationale

### A. Home Screen Redesign ("Director's Cut")
Rebuilt the Home Screen from a marketing-style landing layout into an iPad-first, casual-app entry experience with zero changes to the underlying studios, saves, Vault v2, offline packs, or cloud sync.

- **`src/components/HomeView.tsx`**
  - **Asymmetric 8:4 Hero Stage:**
    - **Today's Daily Pick:** Date-seeded deterministic daily selection from `COLOR_BY_NUMBER_PAGES` (rotates automatically by local `YYYY-MM-DD`). Renders an automatic diagonal painted-to-sketch split directly in CSS (`clip-path` over `artImageUrl` + grayscale/contrast sketch layer) so every puzzle gets a half-colored preview without creating extra image assets.
    - **Surprise Me (Uncolored Randomizer):** 3-way segmented mode selector (`Freehand` | `Numbers` | `Mystery`) with mode-aware fanned mini cards peeking from the top tray. Filters out already-started items using real `recentProjects` (`stockPageId`), `readCbnSavedMeta`, and `readMosaicSavedMeta`, shows the live remaining uncolored count, and launches straight into a random untouched item (falling back to a random favorite if all are colored).
  - **Continue Coloring + Stitched Quick-Starts:**
    - Merges up to 3 most-recently-updated active items across Freehand (`recentProjects`), in-progress Color by Number (`filledCount > 0 && percent < 100`), and in-progress Mystery Mosaics (strictly zero-spoiler via `readMosaicPreviewUrl` or `?` fallback), filling empty slots with curated starters on fresh profiles.
    - Paired with two stitched-notebook quick-start tiles (**Blank Sheet** and **Photo to Ink**) and an **Open My Book** link to Saved Projects.
  - **The Coloring Bookshop:**
    - Three upright portrait (`aspect-[3/4]`) hardcover Studio Volumes (**Freehand Books**, **Color by Number**, **Mystery Mosaics**) with spine creases, page edges, and silk bookmark ribbons resting on a shelf ledge.
    - **Browse by Category Book** shelf directly below with a `Freehand` / `Numbers` / `Mystery` switcher, rendering each category as its own collectible upright mini hardcover book.
- **`src/App.tsx`**
  - Passed `onOpenMosaic={handleOpenMosaic}` and `onStartStockPage={handleStartStockPage}` into `<HomeView />` so **Surprise Me** and **Continue Coloring** can launch all three modes directly.
  - Shifted the root app container and footer border to the Kindle-soft warm parchment / evening charcoal palette.
- **`src/components/TopNav.tsx` & `src/index.css`**
  - Harmonized header backdrop and `html, body` colors to `#F3EDE2` (Kindle-soft light parchment) and `#161513` (cozy evening charcoal dark mode) to reduce glare on long iPad sessions.

---

### B. Production Build Size Reduction (341 MB → 123 MB)
Publishing failed because `dist/` was **341 MB** against the **250 MB** hosting limit. Auditing `dist/` revealed ~217 MB of duplicate and dead assets alongside the authoritative 118 MB `dist/art/` folder.

- **`vite.config.ts`**
  - **Eliminated 217 MB of build duplication:** Replaced `copy-unbundled-src-assets` with `prune-duplicate-dist-art` in `closeBundle`. Because `immutable-artwork` already reads every referenced file in `src/data/stockPages.ts` and `src/data/colorByNumberPages.ts`, emits all 526 files into `dist/art/<sha256>.*`, and rewrites all production URLs to `/art/<sha256>.*`, copying `src/assets/` (155 MB, including 95 MB of unused raw baking inputs in `src/assets/cbn/`) and keeping Vite's copied `dist/assets/cbn/` (59 MB) and `dist/assets/aistudio/` (6.2 MB) was pure duplication. `prune-duplicate-dist-art` cleans `assets/cbn`, `assets/aistudio`, and `src/assets` from `outputDir` after build while leaving all source files untouched on disk for `vite dev`.
  - **Split Firebase into its own vendor chunk (`vendor-firebase`):** Added `/node_modules/firebase/` and `/node_modules/@firebase/` to `manualChunks`. This reduced the main entry chunk `index-*.js` from **1,853 KB (401 KB gzip)** down to **511 KB (110 KB gzip)** so future UI updates on iPad PWAs do not re-download ~291 KB gzipped of Firebase Auth/Firestore SDK.
  - **Cleaned Service Worker precaching (`dist/sw.js`):**
    - Removed `ico` from `workbox.globPatterns` (preventing `favicon.ico` from being precached twice alongside `includeAssets`).
    - Added `'**/BrushQaRunner-*.js'` to `workbox.globIgnores` so the dev-only QA harness is not precached in production.
- **`public/favicon.ico` & `favicon.ico`**
  - Replaced an 854 KB 1024×1024 JPEG misnamed `.ico` with a genuine **11.2 KB** multi-resolution (16×16, 32×32, 48×48) PNG-in-ICO generated directly from `public/pwa-192x192.png`.
- **Deleted unused files**
  - Removed `public/assets/aistudio/` (12 old chat screenshot attachments, 6.2 MB, 0 references).
  - Removed `src/assets/images/hero_atelier_spread_1796418614599.jpg` (~600 KB, unreferenced after the Home Screen redesign).
- **`package.json`**
  - Removed 6 unused dependencies: `@google/genai`, `dotenv`, `express`, `@types/express`, `autoprefixer`, and `tsx`.
  - Moved `eslint` and `@firebase/eslint-plugin-security-rules` from `dependencies` to `devDependencies`.

---

## 2. Verified Post-Change State

- **`dist/` total size:** **123 MB** (127 MB of headroom below the 250 MB limit).
- **`dist/art/` integrity:** **526 / 526** unique `/art/<sha256>.*` files referenced by the production bundle exist on disk (**0 missing**, **0 unused orphans**). Zero existing artwork bytes were modified, so all SHA-256 digests match existing Vault v2 backups and Offline Packs.
- **Service Worker (`dist/sw.js`):** **31 / 31** precached app-shell entries exist on disk (**0 duplicates**, **0 missing**, `BrushQaRunner` excluded).
- **Dev assets on disk:** All **126** stock pages in `src/assets/images/` and **600** baked CBN files in `public/assets/cbn/` remain intact for `vite dev`.
- **Type-check & build:** `tsc --noEmit` and `vite build` both pass cleanly.

---

## 3. How Codex Should Function With These Changes

### Build & Asset Rules (Critical — Keep `dist/` Under 250 MB)
1. **Do NOT re-introduce `copy-unbundled-src-assets` or ship duplicate copies of `public/assets/cbn/` in `dist/`.** `immutable-artwork` is the single production asset pipeline (`dist/art/<sha256>.*`).
2. **Adding new artwork:**
   - New stock coloring pages in `src/data/stockPages.ts` must continue pointing to `/src/assets/images/...` and new baked Color-by-Number puzzles in `src/data/colorByNumberPages.ts` must continue pointing to `/assets/cbn/...` so `immutable-artwork` automatically hashes and emits them into `dist/art/`.
   - If you ever add a static UI image referenced *outside* `stockPages.ts` or `colorByNumberPages.ts`, use a standard ES `import imgUrl from '../assets/...'` so Vite bundles and hashes only that file—never copy all of `src/assets/` into `dist/`.
   - Keep `src/assets/images/` and `public/assets/cbn/` on disk for dev mode (`vite dev`) and build inputs. `src/assets/cbn/` (95 MB raw baking inputs) is already excluded from `dist/` and only matters for `scripts/bakeCbnRegions.mjs` (or Git repo size if you decide to archive it later).
3. **Never re-encode existing artwork in place:** `src/lib/vault.ts` and `src/lib/artPack.ts` verify exact SHA-256 hashes on `/art/<sha256>.*`. Changing bytes of published artwork breaks Vault v2 stock hash verification for existing backups. For *future* expansion packs beyond ~200 MB total `dist/`, encode new assets as WebP or host new packs externally.

### Lockfile & Lab Suite Compatibility
4. **Refresh `package-lock.json` before running `npm ci`:** Because 6 unused packages were removed from `package.json` and 2 lint packages moved to `devDependencies`, run `npm install --package-lock-only` (or `npm install`) locally before running Windows `npm.cmd ci` lab commands from `lab/README.md`.
5. **`lab/build.mjs` and `lab/` harnesses:**
   - `prune-duplicate-dist-art` uses Vite's resolved `outputDir`, so both `dist/` and `lab/build.mjs`'s `build/` directory receive the same clean output (`art/` without duplicate `assets/cbn/` or `src/assets/`).
   - Every `COLOR_BY_NUMBER_PAGES` entry defines explicit `artImageUrl`, `thumbUrl`, `idMapUrl`, and `metaUrl` rewritten to `/art/<sha256>.*`. If any future test checks production/candidate `build/` files directly, assert against `/art/<sha256>.*` rather than expecting duplicate `/assets/cbn/` or `/src/assets/` folders in `build/`.
   - `HomeView.tsx` reads puzzle progress exclusively through `readCbnSavedMeta`, `readMosaicSavedMeta`, and `readMosaicPreviewUrl` (backed by `safeReadLocalStorage` in `src/lib/scratchMode.ts`), preserving interrupted Vault v2 staged-key hiding. Keep using those helpers—never read `localStorage` puzzle keys directly in UI components.

### Home Screen & Security Invariants
6. **Home Screen conventions:**
   - Preserve the Kindle-soft palette tokens (`#F3EDE2` light / `#161513` dark) across Home, `TopNav`, and `index.css`.
   - **Browse by Category Book** automatically generates one hardcover book per category from `COLORING_CATEGORIES`, `COLOR_BY_NUMBER_PAGES`, and `MYSTERY_MOSAIC_ITEMS`. Adding a category to those catalogs automatically adds its book to the Home shelf.
   - Never leak `item.artImageUrl` for incomplete Mystery Mosaics in **Continue Coloring**, **Surprise Me**, or **Category Books**—only use `readMosaicPreviewUrl(item.id)` or the obsidian `?` cover until `completed === true`.
7. **Firestore rules deployment reminder:**
   - Remember that `firestore.rules` (updated earlier with `paper`, `fxLayerJson`, `previousUpdatedAt`, and `/projectDeletes/{projectId}`) must be deployed to Firebase before rolling out clients that write those fields to live Firestore.
