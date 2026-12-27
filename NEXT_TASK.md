# NEXT_TASK.md

## Current development objective

Implement **WB-6: Export** from `docs/WHITEBOARD_SPEC.md` as the next phase. WB-0/WB-1 (`8b947cb`, docs `19ce861`), WB-2 (`743e6e6`), WB-3 (`7a0925d`, `c55e831`), WB-4 (`598698c`), WB-5 (`0133642`), and V8 Layerbase rollout (`v8`) are complete and pushed; WB-5 independent-review fixes are verified locally and uncommitted.

## WB-5 implementation status (2026-12-27; committed in `0133642`, review fixes uncommitted)

- Added `WhiteboardLayersPanel.tsx` with top-first object/group rows, multi-selection, inline rename, drag/drop ordering, front/back/forward/backward controls, lock/unlock, hide/show, Show All Hidden, delete, and collapsible hierarchy rows for mind maps.
- Added `WhiteboardAlignmentToolbar.tsx` with left/center/right and top/middle/bottom alignment, horizontal/vertical distribution, equal horizontal/vertical spacing, grouping/ungrouping, stacking, lock, and hide actions. Controls disable when selection size is insufficient.
- Extended `canvasAdapter.ts` with Excalidraw-native `groupIds`, `locked`, order/index, reversible hidden metadata, safe bound-element deletion, rotation-aware bounds, alignment/distribution, and selected-layer operations. No separate canvas/history layer; the temporary `fractional-indexing` direct dependency was removed and Excalidraw's `syncInvalidIndices` handles reindexing only affected runs.
- Integrated both panels in `WhiteboardEditorPage.tsx` and the layer toggle in `WhiteboardToolbar.tsx`. The adapter uses `getSceneElementsIncludingDeleted()` because Excalidraw's regular getter drops deleted elements; hidden elements now survive later edits, saves, fingerprints, and deserialization. Restoring hidden connectors waits until their bound endpoints are visible.
- Independent-review fixes (uncommitted): preserve soft-hidden elements across forward/backward reorder swaps; exclude bound arrows and locked elements from alignment/distribution units; restore `boundElements` for bound labels when showing hidden containers after a reload; align `hiddenCount`, `canGroup`, `canAlign`, and `canDistribute` with visible rows/logical units. Added 5 regression tests in `whiteboardLayers.test.ts` (11 tests total).
- Verification (2026-12-27): backend `./mvnw.cmd -q test` 53 run / 0 failures / 0 errors / 4 Docker-only skips; frontend `typecheck`, `test -- --run` (**78 tests passed across 11 files**), and `build` succeed (Vite chunk-size warnings).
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
- Interactive WB-4 connector attachment/move behavior in a real browser — unit/integration tests use a stateful Excalidraw mock.

## Next decision

WB-5 is committed, pushed, and locally verified; its review fixes are verified in the working tree. The next planned phase is **WB-6: Export** (PNG, SVG, PDF); no commit, push, or deployment of the review fixes has been performed. Do not implement WB-7, AI, collaboration, sharing, or comments as part of WB-6.

## Relevant files

- `docs/WHITEBOARD_SPEC.md` — WB-0–WB-7 backlog and requirements
- `backend/src/main/resources/db/migration/V8__whiteboards.sql`, `backend/src/main/java/com/youdemy/whiteboard/`
- `frontend/src/components/whiteboards/` (`canvasAdapter.ts`, `mindMapService.ts`, `WhiteboardCanvas.tsx`, `WhiteboardMindMapBar.tsx`, `WhiteboardLayersPanel.tsx`, `WhiteboardAlignmentToolbar.tsx`, `WhiteboardToolbar.tsx`, `WhiteboardToolPalette.tsx`, `WhiteboardPropertiesPanel.tsx`), `frontend/src/pages/WhiteboardEditorPage.tsx`, `frontend/src/pages/WhiteboardsPage.tsx`, `frontend/src/hooks/useWhiteboardAutosave.ts`, `frontend/src/__tests__/whiteboards.test.tsx`, `frontend/src/__tests__/whiteboardLayers.test.ts`, `frontend/src/__tests__/mindMapService.test.ts`, `frontend/src/__tests__/whiteboardMindMap.test.tsx`
- `AGENTS.md`, `CURRENT_STATUS.md`, `CHANGELOG.md`, `README.md`, `DEPLOYMENT.md`, `PROGRESS.md`
