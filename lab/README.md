# Hearth & Hue local preservation lab

Branch `codex/hearth-preservation` started at `61919be4d68787dd0cc12afc6887ccb042429500`. The workspace already contained an empty Git repository, so the checkout used fetch and switch. No recovered patch was applied. The two recovery deliverables matched SHA-256. The offline work at 3038f26 is absent here.

## Reproduce on Windows

Node 26.3.0, npm 11.17.0, Playwright 1.66.1 in the preparation folder, Chromium 161.0.8219.4 and WebKit 27.2. The original lock omitted vite-plugin-pwa and Vite rejected the old esbuild peer. The updated lock and esbuild range support npm ci. npm still warns about TypeScript peers in ESLint dependencies. Lint here is tsc --noEmit.

Use a disposable checkout with no existing data, no accounts and no live endpoints. The lab build replaces Firebase config with demo-hearth and connects to loopback emulators. Tests block external app traffic and service workers. The storage drill bundles the real storage and FX modules against fake cloud functions. No emulator is required for those tests.

```powershell
$p = "$HOME\Downloads\HearthAndHue-Preparation"
npm.cmd ci --no-audit --no-fund
npm.cmd run lint
$env:HH_CANDIDATE = '1'
node lab/build.mjs
node lab/drill.mjs $p
python -m http.server 4211 --bind 127.0.0.1 --directory build
```

In a second PowerShell terminal at the same checkout, with the kit's Playwright and matching browsers installed, use fresh output paths each time.

```powershell
$p = "$HOME\Downloads\HearthAndHue-Preparation"
$env:HH_BUILD = (Get-FileHash build/index.html).Hash
foreach ($engine in 'chromium','webkit') {
  node lab/save.mjs $p $engine
  if ($engine -eq 'chromium') {
    node "$p\visual\harness.mjs" --browser chromium --suite baseline --url http://127.0.0.1:4211 --out "$p\runs\repeat-chromium"
  } else {
    node lab/visual.mjs $p --browser webkit --suite baseline --url http://127.0.0.1:4211 --out "$p\runs\repeat-webkit"
  }
}
python "$p\visual\compare.py" "$p\runs\A1\canvases" "$p\runs\repeat-chromium\canvases"
```

## Evidence and decisions

- The initial storage-test.cjs resolved a failed database open. A cloud row 2 seconds newer replaced dirty local paint. A row 500 ms older marked local paint synced. gallery.cjs also marked three unmatched revisions synced. Function extraction no longer models the refactored transaction, so the lab now exercises the modules in a browser.
- A1 and A2 each passed 9/9, with 28 matching Chromium canvas captures. Manual save alone misses the quota and Back failures. Synthetic shots, console logs and results are under the preparation folder's runs directory.
- Original WebKit W1 passed 4/9. Supplying the fixture bytes directly fixed Windows file selection. W2 passed 7/9. Its marker retained 7,127 painted pixels but changed RGB on reopen. A 256 by 256 alpha ramp reproduced the rounding through drawImage. Native RGBA checkpoints now use fast-png and putImageData. Legacy scaled images retain the browser decoder. The mosaic test now targets the app's visible amber Find ring instead of guessing a bright tile. No color tolerance or assertion was relaxed.
- The atomic transaction writes a local revision and paired history. A synchronous throw on history explicitly aborts the pending project write. Back waits for the newest local request, with visible Retry on failure. Cloud work runs separately. Large FX stays intact locally, including the 203,318-byte test. Upload never retries without FX.
- Vault v2 captures owner-filtered projects and paired history in one read transaction. Guest exports include device puzzles because the existing puzzle keys have no account identity. Stock art stays external and must match its exported hash. The checksum detects accidental changes and provides no authentication. Restores use deterministic device-only IDs, preserve existing projects, and never replay pending deletes. V1 lacks history and asset hashes.
- A transaction compares editable content with its last acknowledged digest. A conflict leaves the remote version intact and keeps a local copy with the original undo history. Renames and deletes persist intent before sync. Verified accounts can distinguish missing valid project IDs from inaccessible existing records, a disclosure to review before deploying the rule. List and existing owner checks remain in force.

## Local Firestore verification

Use an isolated directory outside the app. The test uses only a demo project, fake identities, synthetic records and an in-memory IndexedDB. Start a dedicated emulator with Java 25 on loopback. No Firebase login is needed.

```powershell
$lab = Join-Path $p 'firebase-lab'
New-Item -ItemType Directory -Force $lab
Push-Location $lab
npm.cmd init -y
npm.cmd install firebase-tools@16.0.1 @firebase/rules-unit-testing@6.0.0 firebase@13.4.0 fake-indexeddb@6.2.9
.\node_modules\.bin\firebase.cmd setup:emulators:firestore
Pop-Location
java -jar "$HOME\.cache\firebase\emulators\cloud-firestore-emulator-v1.23.0.jar" --host 127.0.0.1 --port 8185 --project_id demo-hearth --rules firestore.rules
```

From another terminal in the repository, run `node lab/emulator.mjs $p`. The test loads this checkout's rules, including the verified missing-document read. A local TCP proxy disconnects the client during a transaction. A standalone SDK disableNetwork call did not reliably block transaction RPCs.

## Recovery checkpoint

Entry SHA-256 B1DABE81F6FADD89AC84E32DE115C2DFA37E85A0639E69302B2FB4EEA03E8622. Both browsers passed fresh-profile file restore and exact paint plus Undo checks, simultaneous tab edits, stock mismatch, malformed vault controls, staged abort, quota and retry. The emulator passed the repository Dirty Dozen and 16 additional denials, owner creation and rename, concurrent edits and deletes, disconnect and reconnect, scoped pending deletion and oversize refusal.

## Release blockers and rollback

No physical iPad, Pencil, production installation, real account or forced OS termination was exercised. A gesture interrupted before its transaction completes is not guaranteed recoverable. IndexedDB and localStorage do not share a transaction. Retry the same vault after an interruption. Do not use this branch on personal artwork. Roll back the synthetic lab by stopping the loopback services and using a clean checkout of the starting revision. Preserve existing installations and data.

## Earlier visual baseline

Build identifier (SHA-256 of the HTML entry referencing hashed chunks) is CEF18E42F85164A693A79D93D88EC5D7526BEDE24B274D04A9FD484C8EC9B99D. Both final-chromium and final-webkit passed 9/9. The ring-targeting adapter changed the chosen mosaic cell in Chromium, accounting for the only A1 difference (3,108 pixels). The original selector in final-original-mosaic reproduced the exact A1 PNG. For matching comparisons use the original harness in Chromium and lab/visual.mjs for WebKit.

In retry-chromium.log and retry-webkit.log, Back completed 62 and 179 ms after the synthetic gesture returned. Both engines preserved the previous project and history on injected quota and abort, recovered through Retry, matched the final stroke, Undo and Redo after reload, and disabled Save on corrupt paint. These are individual desktop observations.

## Interrupted recovery and two-client follow-up

Entry SHA-256 5F57FC01F5A576C477A5F5DEBE2286595F63BAECAE5EF07687F31714513D48F7. A Web Lock serializes imports. Before committing projects, a small localStorage marker records the file digest and missing puzzle keys. Readers hide staged keys until the marker clears. Retry the same guest file in Saved Projects → Vault if interrupted. Keep the original file. Recovery needs Web Locks, room for both copies and access to matching stock assets. The marker cannot recreate the backup. Existing puzzle values that differ stop the import.

The isolated browser bundle pauses after one puzzle write. An observer in the same profile checks that the key is physically present and hidden from application readers. The writer tab closes without cleanup. A fresh document resumes from the same file, with both projects intact and six progress entries visible. Chromium and WebKit passed, including restored pixel and history checks. This simulates a killed tab at a chosen point and does not certify device power loss.

The emulator test also races two independent client contexts backed by different fake IndexedDB instances. Exactly one edit commits remotely, with the other preserved as a local copy alongside its undo stack. The test does not exercise production authentication, deployments, physical devices or installed app upgrades.

## Mixed clients and rules

Run the emulator suite with Git history including 61919be. It bundles that revision's storage client and exercises it alongside the candidate with separate synthetic databases. Under the original protocol the older client replaced newer paint. The candidate rules allow legacy saves until a document is upgraded. After upgrade, each write must name the previous server timestamp. Older clients can read the project but their writes and deletes fail. Keep their local copies and upgrade before editing across devices. Legacy-only documents remain vulnerable to competing legacy edits.

A candidate delete writes a private timestamp receipt in the same transaction. This costs an additional write and permanently retires that ID. The emulator rejected stale updates, unpaired deletes and receipts, receipt reads and recreation. The 12 repository cases and 16 additional denial checks passed. Original rules rejected the new save format, leaving the local revision pending until the candidate rules were restored. Plan rules rollout before client rollout. No rules were deployed.

## P1 studio input and repeated sessions

Demo HTML SHA-256 BBB927EA5280E0880EAE7DFFBAF550AA2D995F6AEE1A5B4A07EBA5D9FAD70107. With the local preview running, use the same preparation directory as above.

```powershell
node lab/input.mjs $p chromium
node lab/input.mjs $p webkit
node lab/input.mjs $p chromium 20
```

Before the fix Chromium showed a lingering hover ring and 3,114 marker preview pixels after pinch or blur. Chromium and WebKit now clear the preview on pinch, blur, pointer cancellation and lost capture. The next stroke and Undo passed. Both engines also passed the save and vault drills.

The 20-cycle run opens synthetic art, draws and exits in one document. After forced collection at cycles 1, 5, 10, 15 and 20, Chromium reported 540 nodes, 288 listeners and zero on-page canvases each time. Earlier apparent growth included detached elements held by DevTools. The harness now waits through locators and transfers the fixture inside the page. The 5% post-warmup tolerance flags DOM growth for review. These counters cannot establish GPU memory use or physical iPad and Pencil behavior.

## P1 gallery, offline collections and history

Demo HTML SHA-256 FF0BB68DA0C89B212E8EAE1242B08B6D850702609E80EBE0D193387E3F786B75. Use the demo build above. The offline test serves that build on a separate loopback port, replaces catalog art with synthetic fixtures, and uses a fresh service worker and profile. The performance test uses the storage bundle with fake cloud functions. Repeat the save, input, vault and emulator drills above after changes.

```powershell
node lab/performance.mjs $p
node lab/offline.mjs $p chromium
node lab/offline.mjs $p webkit
```

### Gallery

IndexedDB v3 adds cards and populates them from project rows in the upgrade transaction. Aborting during backfill left v2 retryable with all 100 synthetic records. Both browsers passed order, cover, stale revision and deletion checks. Each project write also updates its card, including vault recovery and cloud conflicts. Synced rows no longer need to be loaded in full to find pending uploads. The live Firestore subscription still receives full records.

Before rollout, export and verify the original vault. Close older tabs. An older build explicitly opening version 2 cannot open a profile already upgraded to version 3. A rollback build would need a compatible database reader and writer. Never delete the database to downgrade.

Five-run median milliseconds for 100 synthetic projects with JPEG covers and 470,000 characters of layer payload each. First cover includes decoding one image and two animation frames in a test page. It excludes React layout and app startup.

| Engine | Full rows | Cards | First cover before | First cover after | Fetch one project |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 101.1 | 14.8 | 105.5 | 33.2 | 0.8 |
| WebKit | 64 | 16 | 78 | 46 | 16 |

WebKit missed the first-cover halving target. Save tests also verified a JPEG cover, a 2400 by 3200 gallery PNG and exact restored paint and Undo.

### Offline collections

Select a category in the library, Color by Number or Mystery Mosaic and use Save offline. Only a controlled page can report readiness. A collection needs every referenced file in the explicit cache. Each cache write follows MIME, digest and image decode or JSON checks. Retry skips completed files. Cold offline launch and drawing were exercised through the library. The synthetic server stops responding during the offline leg. The test changes the catalog bytes and worker precache revisions, waits for a user-approved update, and confirms the earlier asset remains cached. It also tests opt-out, mismatched bytes, injected quota failure and retry. This does not certify every puzzle or OS eviction behavior.

The build emits 526 hashed files (123,480,578 bytes) alongside the original paths for compatibility. They are excluded from shell precaching. Downloaded revisions remain until browser eviction or user storage management. Keep a backup. New local stock saves pin their artwork URL. A differing catalog revision prevents sending that painting to the ID-only cloud schema. Legacy and cloud-only rows lack historical hashes. Keep stock IDs stable and do not replace published art in place.

### Undo and Redo

History retains up to 25 states and shares unchanged 32-row bands. Buffered commits report the same bounds used to draw. Other operations inspect the full surface. Persisted PNG and paired FX history formats are unchanged. Thumbnails and gallery PNG downloads use asynchronous blob encoding.

For 25 small-stroke states, distinct retained RGBA buffers totaled 9,734,400 bytes versus 108,000,000 for full copies. Broad fills reached 108,000,000 bytes. This excludes transient copies, encoded data and GPU allocations. Byte comparisons passed through eviction, full Undo and Redo, a branch and a broad fill.

Mean milliseconds for 192 restore operations and 30 captures per path in one desktop run.

| Engine | Full restore | Shared restore | Full read | Buffered capture | Unbounded area capture |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 0.435 | 0.044 | 3.88 | 0.13 | 3.47 |
| WebKit | 1.010 | 0.229 | 2.27 | 0.27 | 5.47 |

The full-area path can cost more, especially on WebKit. These measurements exclude persistence, FX rendering and display latency. Physical iPad, Pencil, sustained memory and thermal checks remain open.

## P2 synthetic checkpoint

Run the demo preview as above and start the isolated Vite source server in another terminal with `node lab/brush-server.mjs`. Use fresh browser contexts.

```powershell
$env:HH_KIT = $p
node scripts/qaBrushesVisual.mjs --url http://127.0.0.1:4213
node scripts/qaBrushesVisual.mjs --url http://127.0.0.1:4213 --webkit
node lab/p2.mjs $p
node lab/precision.mjs $p
```

Chromium and WebKit passed the synthetic wall, ink, diagonal, doorway, fill, eraser, blender, release position, marker and pencil checks. The 150-preset harness reported zero bleed in its test scene. The final 100-segment timing run had zero Chromium and 16 WebKit entries over 16 ms. Counts vary across runs. These are desktop samples. The brush trials and one-pixel bridge are optional. Animated FX require freehand and locked erasing preserves vector effects.

Both engines passed 16-bit PNG decoding, invalid map rejection, independent progress, interrupted Find, detail switching, Undo, completion and reload. A changed mosaic grid was refused without resampling progress. Existing legacy saves lack revision fingerprints. Synthetic checks do not certify the published puzzle library, physical Pencil behavior or personal preference. The guest save, input and offline regression suites passed on both engines.

### Freehand FX and brush timing

With the same demo preview and source server running, use the following checks.

```powershell
node lab/effects.mjs $p
node lab/brush-timing.mjs $p
```

The FX test starts each fresh profile with the book lock enabled. The blank sketchpad ignores the preference and leaves it intact. A locked book refuses FX until the user selects Freehand. The test samples moving sparkles, checks Undo and Redo, draws the other nine effects, verifies all ten saved types after reload and reopens the project. The region suite also checks edge pixels, upload reuse and changing sides of a wall.

The focused WebKit probe draws 100 segments per sample, includes readback and puts two colors under the blender. It reports the first stroke and median of seven repeats. To compare local sources, pass an optional Vite path such as `/.scratch-qa/base` containing the earlier revision's `src/lib` and `src/data`. In a paired desktop run against `6e84199`, Nose Sheen dropped from 11 to 2 ms and Blender from 7 to 5 ms in the repeated samples. Other differences were within 1 ms. Results vary by run.

Keep the full sweep as a separate check. Chromium met the 16 ms target and three WebKit sweeps had 6, 5 and 5 misses. Nose Sheen, Blender, Chrome, Airbrush and Candy Wrap missed in all three. Both browsers reported zero bleed in the synthetic scene. Desktop timing does not establish iPad performance. Visual preference approval remains open.

### Material review and oil paint

Oil Paint uses Classic Oils by default, the approved B2 Glaze and Impasto. Studio strokes use the buffered renderer. Repeated coverage reduces the canvas texture, pickup follows the stroke within the active region, ridge lighting follows the nib and dark glazes use an optical density approximation. Pickup treats existing paint as available regardless of age. Saved pixels carry the appearance, with no separate depth or wetness channel.

With the lab module server on 4213, run `node lab/oil-check.mjs $p webkit` and repeat with chromium for contact, accumulation, directional pickup, mask, relief and mixing checks. The timing probe measures renderer calls only. Use `node lab/material-proof.mjs $p webkit studio` for the studio renderer and replace studio with gouache for the unapproved matte study. With the local guest build on 4211, `node lab/oil.mjs $p` exercises the style picker, undo, redo, save and preferences on both engines. Here $p is the preparation directory.

### Gouache and Airbrush visual review

Creamy Gouache is the approved design default. Flat Gouache remains unchanged. Use the material proof command above with `dry` for original C1 and proposed C2. The original `gouache` sheet keeps C1 for regression checks. C2 links bristle contact across neighboring hairs and preserves pigment on shorter strokes. Visual references included [Sarah Burns's woodland study](https://learn.etchrstudio.com/programs/sarah-burns_mastering-the-dry-brush-technique-with-gouache) and [Judd Mercer's Elk Meadow](https://www.chairish.com/product/35540227/020-plein-air-elk-meadow-co-32622-by-judd-mercer-gouache-landscape-of-mountains-and-trees). All rendered paths remain synthetic.

Use `airbrush` for the next comparison. Velvet spreads a lighter dose over a larger area. Focused concentrates the spray for tighter edges. Both are lab studies.

C2 is the approved Dry Brush design alongside Creamy and Flat Gouache. The original sheet remains the baseline. Use `velvet` and `focused` for the paired Airbrush studies and `node lab/airbrush-check.mjs` for pressure, overspray, repeatability, pass buildup and sampling checks.

Airbrush A2 Velvet and B2 Focused are the approved designs for one family with Velvet as the default. Integration is pending. For the next review use `calligraphy` to render the shared synthetic sunset and hand-drawn Noël lettering. All three nibs receive the same curves and pressure sequence. The study supplies pressure from the lettering path for comparison. It does not test live finger input.

## P3 edition isolation

With the preparation kit path in `$p`, run from the repository root with Node 26 and Java 25+ on PATH or JAVA_HOME. The account test uses the local Firestore emulator jar v1.23.0 from the Firebase CLI cache.

```powershell
node lab/build.mjs --synthetic
node lab/build.mjs --cedar
node lab/edition-check.mjs $p
node lab/edition-accounts.mjs $p
```

Both builds use generated RGB art and their own manifest, icons, project ID, theme, catalog and dedication. They refuse to mount outside their assigned origin. Only the lab runner can build them. The default build keeps the existing edition and storage keys.

| Preview | Origin | Firestore emulator | Output |
| --- | --- | --- | --- |
| Lantern | http://127.0.0.1:4214 | demo-lantern on 8186 | .scratch-qa/edition |
| Cedar | http://127.0.0.1:4215 | demo-cedar on 8187 | .scratch-qa/cedar |

The browser runner owns both loopback servers. It checks output paths, hashes, selected content, private string markers, app identities and emulator addresses. It serves a deliberately misplaced build before registration. Chromium and WebKit use a shared profile per pair to check home recommendations, library and number packs, cache contents, offline reopening and mosaic navigation. The app uses catalog spotlights and starter suggestions. The Bookshop uses the selected puzzle catalog for its date-based daily pick. Removing Lantern's worker and caches must leave Cedar usable offline.

The account runner starts two temporary Firestore processes and loads the repository rules. Both use the same synthetic owner and document IDs with different content. It checks owner queries, denials for other users, anonymous reads, unverified creation and continued writing after one service stops. Auth claims are mocked. This does not exercise real identity providers or live token verification.

These are local test editions. A real second release still needs a separately provisioned origin, private Firebase project and Auth configuration, an approved catalog and an audit of its actual build output. Never ship a preview or share the default edition's production project.

## P4 isolated trials

Run `node lab/p4.mjs $p` from the repository root with the preparation kit path. The runner bundles the studio source in memory, launches offline Chromium and WebKit pages and writes the comparison sheets and raw JSON under `.scratch-qa/p4-*`. No service or imported art is required. The PNG rows are independently shuffled for conversion and watercolor. Judge before reading the JSON order key. Zero puts the baseline on row A. One puts it on row B. For conversion the baseline is the converter in commit 5dacf7b, which must be available locally. The comparison uses the integrated studio code. Both browsers share that key.

- **Conversion.** The generated portrait, fur, flower and architecture each have five probe locations. The actual Color-Lock selector must return a region covering 0.1–15% of the page without reaching the exterior probe or another seed. Two sizes (360 × 480 and 540 × 720) and Fine/Bold produce 80 checks per pipeline per browser. The runner also checks source preservation. Count and ink fraction are proxies for usability. The Bold sheet shows the larger outputs. The guided trial replaces smoothing only on Bold portraits and pets. The broader trial lost one Fine facial fill. The selected conversion timing is the median of the four targeted calls including PNG encoding. Small samples and browser warm-up make timing unsuitable for a speed claim.
- **Watercolor.** Compare Organic with one redistribution of coverage at lift inside the wet footprint, including a modest stain where pigment collects. Blue/yellow, red/green and skin-tone pairs run in both orders. A one-pixel barrier, zero net alpha transfer, history restoration and decoded PNG checks protect boundaries and appearance. The JSON preserves raw channel differences alongside alpha and visible differences. No persistent wet layer is added.
- **Graphics.** A 900 × 1200 locked wash uses 100 segments, alternating variants, one warm-up and nine measured strokes per variant. Draw includes buffer setup. Commit includes clipping and a pixel readback. The WebGL2 probe uploads and reads the same RGBA bytes and tries simulated context loss, restoration and a second transfer when supported. This tests transport only. The CPU raster remains authoritative.

These tests use original procedural fixtures and local code without downloaded model weights. The approved Bold portrait and pet paths are integrated. Watercolor settling and GPU transport remain lab-only. Physical iPad latency, sustained heat and real photo quality remain unmeasured.

### P4 reference run

| Measure | Chromium | WebKit |
| --- | --- | --- |
| Current / trial usable probes | 76 / 80 of 80 | 76 / 80 of 80 |
| Current / trial targeted conversion median | 324 / 351 ms | 246 / 250 ms |
| Current stroke drawing / commit | 203 / 2.5 ms | 152 / 3 ms |
| Additional trial redistribution time | 6.7 ms | 3 ms |
| Maximum PNG reload error, raw RGB / premultiplied RGB / alpha | 0 / 0 / 0 | 63 / 1 / 0 |
| Exact WebGL2 upload/readback before and after restoration | Yes | Yes |

The guided option warrants a blind review for fill quality only. Retain the current wash as the default. The extra step costs time and the change is subtle. Compositing was a small fraction of stroke time, so a new GPU renderer is unwarranted. Neither offline test page exposed the WebGPU API. These results do not establish device support.

## iPad preparation and first-use checks

Build both synthetic editions as above. Run `node lab/edition-check.mjs $p --ipad` to audit the outputs and launch a touch-enabled WebKit context. It generates four images in `.scratch-qa/ipad-samples`, checks both full-size guided imports, rotation, short-window layout, the brush preview, Back after editing, global Comfort, puzzle metadata, gallery links and palette scrolling. The one-of-385 and mosaic summaries are fabricated in the isolated context. The scroll test narrows the synthetic palette to exercise overflow. The separate full edition check covers offline navigation.

See [the device checklist](ipad.md). Package only the audited Lantern build under website, the four generated PNGs under samples and the checklist. These tests do not measure Pencil or physical iPad behavior.

Hash routes use `#/library/<page-id>`, `#/numbers/<puzzle-id>` and `#/mysteries/<mosaic-id>`. Reloading `#/studio` returns to Saved Projects to keep private drawing identifiers out of URLs.

## Website and Home Screen storage isolation

Run a dedicated demo-hearth Auth emulator on 127.0.0.1 port 9195 alongside Firestore on port 8185 with this checkout's rules. After the emulator suite finishes, run `node lab/cloud-browser.mjs $p`. Three isolated browser profiles use the same origin, mocked Google credentials and real project storage functions. The test compares PNG data after writes from both directions, reloads WebKit and queries as a second account. It skips the real OAuth popup and app UI.

Before claiming production parity, compare the named database's active rules with the tested rules. The original 61919be policy rejects new transactional saves. On an approved test origin with synthetic data, verify Google sign-in in Safari and a separately installed iPhone Home Screen app, then check a new drawing, reverse edit, offline resume and account switch. Keep guest saves in their originating profile.

## Account sync verification and release boundary

The app uses the named database from firebase-applet-config.json. Target only that database when releasing Firestore rules. Keep a copy of the active ruleset and its release ID before changing it. After deployment, read back the named release and compare its source with firestore.rules. An administrative readback does not verify end-user access.

The browser test covers independent IndexedDB and local storage, a guest copy with history, puzzle import into empty slots, a disconnected puzzle conflict, and cross-account and cross-edition separation. The signed-in progress records live under users/{uid}/editions/{edition}/state/{key}. Versions advance on a successful transaction. Changes made during a puzzle session are reconciled after exiting it. Guest progress stays in its original profile until explicitly copied. A custom jacket links to a drawing or puzzle, so the corresponding artwork must also be available on the receiving device.

For a live acceptance check use a dedicated Google test identity and synthetic art only. On the actual site and its installed Home Screen app, sign in separately. Confirm matching account addresses. From Saved Projects check drawing status and progress time. Create one small drawing, wait for Cloud, then open, edit and save it on the other side. Verify the changed pixels in the first session. Test both puzzle modes, a cover, comfort and theme. Reload both sessions. Verify a second test account cannot see the first account's entries. Never clear browser storage to test a sign-out.

### Artist controls and layer study

After building the synthetic edition, run `node lab/artist.mjs $p` with the preparation kit path in `$p`. Use `--mom` with `MOM_CHECK` pointing to a separately built, empty Mom project to run the same checks against its dist folder. The runner serves files in memory on loopback and blocks other origins.

`node lab/layer-study.mjs $p` uses synthetic paint only. It checks independent paint frames, opacity, visibility, Undo, Redo and a lossless PNG round trip in a disposable two-layer document. This experimental document is separate from the Vault format. Three RGBA surfaces alone require about 12.4 MiB at 900 by 1200 and 49.4 MiB at 1800 by 2400. Test actual device memory pressure, old-client behavior and cloud storage before enabling layered documents in the studio. Do not flatten an editable save silently.
