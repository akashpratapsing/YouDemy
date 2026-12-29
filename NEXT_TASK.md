# NEXT_TASK.md

## Current development objective

Review and commit the **Notion-inspired Notes editor upgrade** (uncommitted in working tree; locally verified with **109 frontend tests across 15 files**, `typecheck`, and `build`).

**WB-7: Stabilization and Final QA is complete locally with verdict `READY WITH LIMITATIONS` (2026-12-29).** No further feature implementation is planned for Whiteboard V1.0. WB-0/WB-1 (`8b947cb`, docs `19ce861`), WB-2 (`743e6e6`), WB-3 (`7a0925d`, `c55e831`), WB-4 (`598698c`), WB-5 plus review fixes (`0133642`, `42dcc07`), WB-6 export (`da5cfad`), docs status fix (`8b7a746`), WB-7 stabilization/final QA (`87f7cb0`), and V8 Layerbase rollout (`v8`) are complete and pushed. WB-7 added only regression tests and documentation.

## WB-7 completion status (2026-12-29; committed in `87f7cb0`, pushed, locally verified)

- **Audit result:** 0 verified product defects in WB-0–WB-6; no product-code, API, schema, migration, or dependency changes. WB-5 review fixes in `42dcc07` remain intact.
- **Regression coverage added:** `backend/src/test/java/com/youdemy/whiteboard/WhiteboardIntegrationTest.java` (`searchEscapesLikeWildcardsAndLongTitlesAreTruncated`: LIKE `%`/`_` escaping + >255-char title → `400 VALIDATION_ERROR` with `fieldErrors.title`), and `frontend/src/__tests__/whiteboardExportDownload.test.ts` (3 tests: blob URL revocation/anchor cleanup, filename sanitization, `throwIfAborted`).
- **Documentation corrected/created:** `README.md` (stale test counts, WB-7 label and QA links), `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` (status executed, filename `Java- Mind Map - v2.png`, vector `<path>` arrowheads), `CURRENT_STATUS.md`, `CHANGELOG.md`, `PROGRESS.md`, and new `docs/WHITEBOARD_FINAL_QA_REPORT.md` (19-item final report), `docs/WHITEBOARD_V1_RELEASE_CHECKLIST.md`, `docs/WHITEBOARD_KNOWN_LIMITATIONS.md`.
- **Sequential verification:** `./mvnw.cmd test` **54 run / 0 failures / 0 errors / 4 skipped** (Docker-only); `npm run -s typecheck` clean; `npm run -s test -- --run` **103 passed / 14 files**; `npm run -s build` succeeded; `git diff --check` clean; `git status --short` / `git diff --stat` show test + docs changes only.
- **Real-browser QA (Google Chrome 159, Windows, Python Playwright with installed Chrome executable):** **111/111 checks passed** (Stage 1 32/32, Stage 2 39/39, Stage 3 28/28, Stage 4 12/12), 0 application page errors. Covers Dashboard/CRUD, real canvas editing, debounced autosave + reload + 409 conflict/recovery, connectors/mind maps, layers/alignment, PNG/SVG/PDF downloads and options, cancellation/URL cleanup, 401/404/400/409 probes, and 100/500/1,000/2,000-element performance (2,000-element capped PDF 6.42 s). Benign third-party `Permissions policy violation: unload is not allowed in this document.` console errors originate in `@excalidraw/excalidraw`.
- **Limitations:** Docker/PostgreSQL Testcontainers skipped (no daemon); Compose stack not started; Firefox/Safari/Edge parity, axe/WCAG audit, and Render deployment not executed; PDF is rasterized artwork (not selectable vector text); 15 `npm audit --omit=dev` advisories remain (transitive; no upgrades without approval). See `docs/WHITEBOARD_KNOWN_LIMITATIONS.md` and `docs/WHITEBOARD_FINAL_QA_REPORT.md`.

## WB-6 implementation status (2026-12-28; committed in `da5cfad`, pushed, locally verified)

- Added `frontend/src/components/whiteboards/export/` (`exportTypes.ts`, `exportDownload.ts`, `whiteboardExportService.ts`, `pngExport.ts`, `svgExport.ts`, `pdfExport.ts`), `WhiteboardExportDialog.tsx`, an Export button in `WhiteboardToolbar.tsx`, and frozen `exportSnapshot` wiring in `WhiteboardEditorPage.tsx`. Exported `ElementBounds` / `getCanvasElementBounds` from `canvasAdapter.ts`.
- Added one frontend dependency: `jspdf@^4.2.1`. No backend, API, migration, or JSONB schema changes; no second canvas engine, history, or test framework.
- PNG uses native `exportToBlob` (1×–3× resolution, background/transparent options); SVG uses native `exportToSvg` (real vector shapes, text, arrowheads); PDF uses native `exportToCanvas` + `jsPDF` with A4/US Letter/A3, portrait/landscape, fit-to-page or overlapping tiles, capped render scale (`8192 px` edge / `24M px` total). PDF contains high-resolution rasterized artwork (text not selectable), documented in the UI and status docs.
- Hidden/soft-deleted layers are excluded, locked visible elements are included, selection scope expands to bound text and connectors with both endpoints in scope, filenames are sanitized from the board title, and loading/cancel (`AbortSignal`)/error states plus object-URL revocation are implemented. The scene snapshot is frozen at dialog open so exports never mutate elements, order, groups, bindings, history, selection, or autosave.
- Added `whiteboardExport.test.ts` (15 tests), `whiteboardExportDialog.test.tsx` (6 tests), and a non-mutating toolbar trigger test in `whiteboards.test.tsx`; updated the Excalidraw mock with `getFiles` and export functions. Set `testTimeout: 10000` in `vitest.config.ts` for parallel-suite stability.
- Verification (2026-12-28): backend `./mvnw.cmd -q test` 53 run / 0 failures / 0 errors / 4 Docker-only skips; frontend `typecheck`, `test -- --run` (**100 tests passed across 13 files**), and `build` succeed; `git diff --check` clean (LF/CRLF warnings only).
- **Manual browser check (completed in WB-7):** `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` was executed locally in Chrome 159 via installed Chrome executable; 32/32 Stage 1 and 28/28 Stage 3 checks passed with real downloads, zero URL leaks, and byte-identical saved `document_data`.

## WB-5 implementation status (2026-12-27; committed in `0133642`, review fixes committed in `42dcc07`)

- Added `WhiteboardLayersPanel.tsx` with top-first object/group rows, multi-selection, inline rename, drag/drop ordering, front/back/forward/backward controls, lock/unlock, hide/show, Show All Hidden, delete, and collapsible hierarchy rows for mind maps.
- Added `WhiteboardAlignmentToolbar.tsx` with left/center/right and top/middle/bottom alignment, horizontal/vertical distribution, equal horizontal/vertical spacing, grouping/ungrouping, stacking, lock, and hide actions. Controls disable when selection size is insufficient.
- Extended `canvasAdapter.ts` with Excalidraw-native `groupIds`, `locked`, order/index, reversible hidden metadata, safe bound-element deletion, rotation-aware bounds, alignment/distribution, and selected-layer operations. No separate canvas/history layer; the temporary `fractional-indexing` direct dependency was removed and Excalidraw's `syncInvalidIndices` handles reindexing only affected runs.
- Integrated both panels in `WhiteboardEditorPage.tsx` and the layer toggle in `WhiteboardToolbar.tsx`. The adapter uses `getSceneElementsIncludingDeleted()` because Excalidraw's regular getter drops deleted elements; hidden elements now survive later edits, saves, fingerprints, and deserialization. Restoring hidden connectors waits until their bound endpoints are visible.
- Independent-review fixes (committed & pushed in `42dcc07`): preserve soft-hidden elements across forward/backward reorder swaps; exclude bound arrows and locked elements from alignment/distribution units; restore `boundElements` for bound labels when showing hidden containers after a reload; align `hiddenCount`, `canGroup`, `canAlign`, and `canDistribute` with visible rows/logical units. Added 5 regression tests in `whiteboardLayers.test.ts` (11 tests total).
- Verification at commit: backend `./mvnw.cmd -q test` 53 run / 0 failures / 0 errors / 4 Docker-only skips; frontend `typecheck`, `test -- --run` (**78 tests passed across 11 files**), and `build` succeed (Vite chunk-size warnings).
- Real-browser drag/drop and large-board behavior remain unverified; component and adapter tests use Excalidraw mocks and no Playwright runner is configured.

## WB-4 implementation status (2026-12-26, committed in `598698c`)

- Extended `canvasAdapter.ts` with genuine Excalidraw-bound connectors (`createBoundArrowElement`, `appendBoundArrow`, `removeBoundArrow`, `createBoundConnector`, `connectSelectedCanvasElements`, `applyConnectorAppearance`, `refreshBoundArrowGeometry`, `computeConnectorGeometry`, `getMindMapMeta`, `isBindableCanvasElement`), AppState-derived connector defaults, straight/curved/elbowed shapes, direction/arrowheads, stroke color/width, geometry refresh on node movement, and safe deletion with `boundElements` cleanup.
- Added `frontend/src/components/whiteboards/mindMapService.ts` (`createMindMapRoot`, `addMindMapChild`, `addMindMapSibling`, `addMindMapParent`, `deleteMindMapSelection`, `layoutMindMap`, `applyMindMapLayout`, `getSelectedMindMapNodeId`, `isMindMapNode`, `isMindMapEdge`) using Excalidraw-native rectangles with bound text and bound arrows, `customData` hierarchy metadata, child reparenting on deletion, and deterministic layout.
- Added `WhiteboardMindMapBar.tsx` (Start Mind Map, Add Child, Add Sibling, Add Parent, Auto-layout, Connect Selected Shapes), connector shape/arrowhead controls in `WhiteboardPropertiesPanel.tsx`, `onCanvasKeyDown` in `WhiteboardCanvas.tsx`, and `Tab`/`Enter` shortcuts in `WhiteboardEditorPage.tsx` suppressed while editing text or interacting with inputs/textareas/contenteditable, plus mind-map-aware deletion.
- Reuses WB-3 `useWhiteboardAutosave.ts` for persistence and Excalidraw native history (`CaptureUpdateAction.IMMEDIATELY`) for undo/redo; no backend, API, or migration changes.
- Added `frontend/src/__tests__/mindMapService.test.ts` (10 tests) and `frontend/src/__tests__/whiteboardMindMap.test.tsx` (5 tests) covering hierarchy creation, bindings and move-following, deletion, auto-layout, connector styling, serialization/restoration, autosave, undo/redo, and shortcut guards.
- Verification (2026-12-26): backend 53 run / 0 failures / 0 errors / 4 Docker-only skips; frontend `typecheck`, `test -- --run` (**66 passed across 10 files**), and `build` all pass. Real-browser interactive connector-move behavior remains unverified (tests use a stateful Excalidraw mock).

## WB-3 implementation status (2026-12-26, committed in `7a0925d` and `c55e831`)

- Extended `canvasAdapter.ts` (`serializeExcalidrawScene` / `deserializeExcalidrawScene` with viewport `scrollX`/`scrollY`/`zoom`, `files`, background/grid settings; `getDocumentContentFingerprint` ignoring tool/menu/selection UI noise) and keyed `WhiteboardCanvas.tsx` by `boardKey` for clean board switching and server reload restoration.
- Added `frontend/src/hooks/useWhiteboardAutosave.ts` with 1.5s debounced autosave, serialized in-flight save queuing, `expectedVersion` optimistic locking, HTTP `409` conflict handling (preserving local edits, fetching server board, offering reload or explicit overwrite), `beforeunload` + back-navigation protection, and per-user/per-board `localStorage` draft recovery.
- Updated `WhiteboardToolbar.tsx`, `WhiteboardEditorPage.tsx`, `AuthContext.tsx` (`useOptionalAuth`), `useApi.ts`, and backend `UpdateWhiteboardRequest.java` / `WhiteboardService.java` (optional `thumbnailUrl` in `PUT /api/whiteboards/{id}`).

## WB-2 implementation status (2026-12-25, pushed)

- Added YouDemy editor chrome in `frontend/src/components/whiteboards/`: `WhiteboardToolbar.tsx`, `WhiteboardToolPalette.tsx`, `WhiteboardPropertiesPanel.tsx`.
- Extended `canvasAdapter.ts` as the sole Excalidraw boundary: snapshot/style presets, sticky-note preset, selection styling and deletion via `CaptureUpdateAction`, native Excalidraw shortcut dispatch for undo/redo/zoom (single history stack), grid toggle, and fit-to-content.
- Updated `WhiteboardCanvas.tsx` (zen mode, `excalidrawAPI`) and `WhiteboardEditorPage.tsx`; title rename uses existing `PATCH /api/whiteboards/{id}`.

## Verification completed earlier (2026-12-24)

- Layerbase PostgreSQL 19.0 `flyway_schema_history`: V1–V8 applied successfully (`v8`); Flyway startup validated 8 migrations with no checksum errors.
- `whiteboards`: 9 columns including `document_data` JSONB; no `playlist_id`, `video_id`, `note_id`, or `collection_id` columns.
- V7 data: 6 root auto collections for the 6 `user_playlists` rows, 6 playlist video notes associated with the `Spring Boot Full Course 2026` auto collection, `JAVA` collection preserved; `notes` = 8 total (including 2 standalone notes, one in `JAVA` and one unorganized).
- Backend started with `ddl-auto: validate`, `/actuator/health` = `UP`, unauthenticated `GET /api/whiteboards` = `401`.

## Remaining unverified items (require external resources or owner action)

- Docker-only `PostgresMigrationTest` (3) and `V7BackfillMigrationTest` (1) — Docker daemon unavailable locally; the V8 PostgreSQL schema assertions have therefore not run via Testcontainers (real Layerbase schema was checked directly instead).
- `docker compose up --build` stack startup — Docker unavailable locally.
- Live YouTube import/resync with a real `YOUTUBE_API_KEY` — tests mock `YouTubeApiClient`.
- Render dashboard settings and redeployment (`backend` / `frontend` root dirs and `VITE_API_BASE_URL`) — repository owner action; see `DEPLOYMENT.md`.
- Firefox/Safari/Edge real-browser parity, automated axe/WCAG accessibility audit, and >2,000-element load testing — not executed locally.
- Transitive production dependency advisories (`npm audit --omit=dev`: 2 low, 3 moderate, 10 high) — major upgrades require explicit approval.

## Next decision

WB-7 stabilization and final QA is complete locally with verdict **`READY WITH LIMITATIONS`**; all 111 real-browser checks passed and 0 product defects were found. WB-7 test/documentation changes are committed and pushed in `87f7cb0`. Owner decision required: (1) run Docker/PostgreSQL Testcontainers and Compose stack verification where Docker is available, (2) repeat browser QA in Firefox/Safari/Edge and run an axe/WCAG audit if cross-browser/support claims are needed, and (3) apply Render deployment settings if releasing to production. Do not implement AI, collaboration, sharing, or comments; no deployment has been performed for WB-7.

## Relevant files

- `docs/WHITEBOARD_SPEC.md` — WB-0–WB-7 backlog and requirements; `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` — executed export browser checklist; `docs/WHITEBOARD_FINAL_QA_REPORT.md` — 19-item WB-7 final report; `docs/WHITEBOARD_V1_RELEASE_CHECKLIST.md` — release checklist and full manual QA procedure; `docs/WHITEBOARD_KNOWN_LIMITATIONS.md` — product and verification limitations
- `backend/src/main/resources/db/migration/V8__whiteboards.sql`, `backend/src/main/java/com/youdemy/whiteboard/`
- `frontend/src/components/whiteboards/` (`canvasAdapter.ts`, `mindMapService.ts`, `WhiteboardCanvas.tsx`, `WhiteboardMindMapBar.tsx`, `WhiteboardLayersPanel.tsx`, `WhiteboardAlignmentToolbar.tsx`, `WhiteboardToolbar.tsx`, `WhiteboardToolPalette.tsx`, `WhiteboardPropertiesPanel.tsx`, `WhiteboardExportDialog.tsx`, `export/`), `frontend/src/pages/WhiteboardEditorPage.tsx`, `frontend/src/pages/WhiteboardsPage.tsx`, `frontend/src/hooks/useWhiteboardAutosave.ts`, `frontend/src/__tests__/whiteboards.test.tsx`, `frontend/src/__tests__/whiteboardLayers.test.ts`, `frontend/src/__tests__/mindMapService.test.ts`, `frontend/src/__tests__/whiteboardMindMap.test.tsx`, `frontend/src/__tests__/whiteboardExport.test.ts`, `frontend/src/__tests__/whiteboardExportDialog.test.tsx`, `frontend/src/__tests__/whiteboardExportDownload.test.ts`, `backend/src/test/java/com/youdemy/whiteboard/WhiteboardIntegrationTest.java`, `frontend/vitest.config.ts`
- `AGENTS.md`, `CURRENT_STATUS.md`, `CHANGELOG.md`, `README.md`, `DEPLOYMENT.md`, `PROGRESS.md`
