# Whiteboard V1.0 — Release Checklist (WB-7)

**Verdict:** `READY WITH LIMITATIONS` (2026-12-29)
**Baseline:** `main` at `8b7a746` (WB-0–WB-6 committed and pushed). WB-7 adds test-only regression coverage and documentation; no product code, API, schema, migration, or dependency changes. WB-7 changes are left uncommitted pending owner approval.

## 1. Pre-release verification (executed sequentially)

| # | Command | Result |
| --- | --- | --- |
| 1.1 | `cd backend && ./mvnw.cmd test` | **54 run, 0 failures, 0 errors, 4 skipped** (`PostgresMigrationTest` 3, `V7BackfillMigrationTest` 1 — Docker unavailable). Warnings: H2Dialect deprecation, ByteBuddy dynamic agent, DockerClientProviderStrategy. |
| 1.2 | `cd frontend && npm run -s typecheck` | Clean (no errors). |
| 1.3 | `cd frontend && npm run -s test -- --run` | **103 passed / 14 files** (0 failed). Warnings: React Router v7 future flags; jsdom `AggregateError` stderr from mocked abort/XHR tests. |
| 1.4 | `cd frontend && npm run -s build` | Succeeded in 39.88 s. Warnings: 4 chunks >500 kB (existing Excalidraw/mermaid vendor chunks). |
| 1.5 | `git diff --check` | No whitespace errors (LF/CRLF autocrlf notice on one Java test file only). |
| 1.6 | `git status --short` / `git diff --stat` | Only WB-7 regression tests + documentation + 2 status docs; no untracked artifacts in repository. |
| 1.7 | `docker info` | **Unavailable** — Testcontainers and Compose stack could not be executed. |

## 2. Real-browser QA (Google Chrome 159, Windows, Python Playwright)

| Suite | Checks | Result | Coverage |
| --- | --- | --- | --- |
| Stage 1 | 32 | **32/32 PASS** | Dashboard CRUD (create, rename, duplicate, search, sort, list view, delete), real Excalidraw canvas editing (rectangle/ellipse/freedraw/text), debounced autosave + reload persistence, mind map hierarchy, layers hide/show, multi-select alignment, real PNG/3× alpha PNG/SVG/PDF downloads, PDF Letter/portrait tiling, filename sanitization, empty-board validation, zero object-URL leaks (`created=5`, `revoked=5`, `pending=[]`, `anchors=0`), zero export PUT/PATCH, unchanged saved canvas. |
| Stage 2 | 39 | **39/39 PASS** | Backend security/data integrity (401 unauthenticated on all endpoints; 404 cross-user; 400 invalid `schemaVersion`/`elements`/`appState`/`files`/oversize >5 MB/blank title; 409 stale `expectedVersion`), 3 rapid edits → 1 PUT debounce coalescing, 409 conflict banner + local recovery draft + reload/overwrite/failed-save states, unsaved navigation `window.confirm` + `beforeunload`, local recovery restore + key cleanup, Retry → persisted. |
| Stage 3 | 28 | **28/28 PASS** | Performance at 100/500/1,000/2,000 synthetic elements (load, layers panel, PNG 1×, edit + autosave round-trip), 2,000-element capped fit-to-page PDF, in-flight cancellation on 3× PNG, simulated renderer error alert + re-enabled controls, SVG arrowheads as vector `<path>` strokes, Undo/Redo unchanged after export, saved document byte-identical. |
| Stage 4 | 12 | **12/12 PASS** | Connector creation with two endpoint bindings, mind map Add Child/Add Sibling/Add Parent/Auto-layout, persisted `customData` nodes + edges, selection-scope SVG with `<text>` labels, dialog auto-close after download, no unexpected console/page errors. |
| **Total** | **111** | **111/111 PASS** | 0 application page errors. Benign third-party `Permissions policy violation: unload is not allowed in this document.` console errors from `@excalidraw/excalidraw`. |

## 3. Defect classification

- **Verified functional defects:** **0** across WB-0–WB-6 (no product-code fixes required; WB-5 fixes in `42dcc07` preserved).
- **Documentation defects fixed in WB-7:**
  1. `README.md` stale test count (`37 tests passed across 8 files` → `103 tests passed across 14 files`).
  2. `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` stale status (`Not executed locally`) and incorrect sanitized filename example (`Java- Mind Map - v2-.png` → `Java- Mind Map - v2.png`); SVG arrowhead check clarified (vector `<path>` strokes, not `<marker>`).
- **Regression coverage added:** `backend/.../WhiteboardIntegrationTest.java` (+1 test: LIKE wildcard escaping and >255-char title validation), `frontend/src/__tests__/whiteboardExportDownload.test.ts` (+3 tests: blob URL revocation/anchor cleanup, filename sanitization, AbortError).

## 4. Complete manual QA procedure (repeatable on any browser)

Use this procedure to reproduce or extend WB-7 verification outside Chrome 159. Setup: start backend (`cd backend && ./mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"`) and frontend (`cd frontend && npm run dev`); register two accounts (`Owner`, `Other`) to test isolation.

1. **Dashboard / CRUD:** `/whiteboards` → create `QA Alpha`; refresh → title persists; rename to `QA Alpha v2`; duplicate → `QA Alpha v2 (Copy)` with identical elements; search `Alpha` → both match; sort by `title_asc` / `created_desc`; toggle list view; delete the copy → dashboard shows one board.
2. **Canvas editing:** open board, draw rectangle, ellipse, freehand stroke, and text; select, move, resize, restyle stroke/fill; wait for **All changes saved**; reload → all elements, styles, and viewport restored; Undo/Redo revert and restore the last edit.
3. **Autosave & conflict:** make 3 rapid edits within 1.5 s → verify one `PUT /api/whiteboards/{id}`; in a second tab (or direct API call) bump `version`, then edit in the first tab → expect `409`, conflict banner, local recovery draft written to `localStorage`, **Reload server version** and **Save my version anyway** both work; simulate blocked `PUT` → **Save failed** + **Retry** persists; navigate away with unsaved edits → confirmation prompt; reload with a recovery draft → **Restore local changes** → autosave clears the recovery key.
4. **Mind maps & connectors:** create two shapes, multi-select via Layers panel, click **Connect Selected Shapes** → bound arrow (`startBinding`/`endBinding`) persists; **Start Mind Map** → **Add Child** ×2, **Add Sibling**, **Add Parent**, **Auto-layout** → nodes/edges persisted with `customData` hierarchy; move a node → bound arrow follows.
5. **Layers & alignment:** toggle Layers panel, rename/reorder/lock/hide a shape; **Show All Hidden** restores bound labels and connectors; multi-select 3 shapes → all six alignments plus horizontal/vertical distribution; locked elements never move; WB-5 hidden-layer preservation on forward/backward reorder holds after reload.
6. **Export (PNG / SVG / PDF):** open **Export whiteboard**; choose **Entire board** explicitly when objects are selected; export 1×, 2×, 3× PNG (including transparent background), SVG, and PDF (A4/Letter/A3, portrait/landscape, fit-to-page and tiled). Verify downloads open and contain shapes, bound text, arrowheads, hidden objects excluded, locked objects included. Confirm SVG contains `<text>` and vector arrowhead `<path>` strokes. Confirm PDF is high-resolution rasterized artwork (text **not** selectable).
7. **Export safety:** start a 3× PNG or tiled PDF on a ≥2,000-element board → **Cancel export** appears, closes dialog, shows `Export cancelled.`, downloads nothing. Simulate a renderer failure (`URL.createObjectURL` throwing) → error alert in dialog, dialog stays open, controls re-enable. After ~1 s check `URL.revokeObjectURL` count equals `URL.createObjectURL` count and no detached `<a>` elements remain. Verify export emits zero `PUT`/`PATCH`, leaves `documentData` byte-identical, and leaves Undo/Redo/selection unchanged.
8. **Security / data integrity:** unauthenticated `GET/POST/PUT/PATCH/DELETE /api/whiteboards...` → `401`; `Other` accessing `Owner`'s board ID on any endpoint → `404`; invalid `schemaVersion`, non-list `elements`, non-map `appState`/`files`, >5 MB document, blank title, >255-char title → `400`; stale `expectedVersion` → `409`; search `q=100%` and `q=_plan` treat `%` and `_` literally.
9. **Performance:** seed boards with 100, 500, 1,000, and 2,000 synthetic valid rectangles via `PUT`; record editor load, Layers panel render, PNG 1× export, and edit + autosave round-trip. Chrome 159 baseline: 2,000 elements → 2.43 s load, 2.01 s layers, 1.74 s PNG 1×, 2.36 s autosave, 6.42 s capped fit-to-page PDF.
10. **Cross-browser (not yet executed):** repeat steps 1–7 in Firefox and Safari/Edge before claiming cross-browser support.

## 5. Release sign-off gates

- [x] Automated backend/frontend suites, typecheck, build, and whitespace checks green.
- [x] All critical user journeys passed in real Chrome 159 (111/111 checks).
- [x] No cross-user access possible; no known critical data-loss issue.
- [x] Existing YouDemy functionality unaffected (53 non-whiteboard backend + 32 non-whiteboard frontend tests pass).
- [x] Limitations documented in `docs/WHITEBOARD_KNOWN_LIMITATIONS.md`; full report in `docs/WHITEBOARD_FINAL_QA_REPORT.md`.
- [ ] Docker/PostgreSQL Testcontainers migration tests and Compose stack startup (blocked: no Docker daemon locally).
- [ ] Firefox/Safari/Edge real-browser pass (not executed locally).
- [ ] Production deployment / Render settings applied by repository owner (no deploy performed).
