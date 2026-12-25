# NEXT_TASK.md

## Current development objective

Decide whether to start **WB-3 (autosave and persistence)** from `docs/WHITEBOARD_SPEC.md`. WB-0/WB-1 (`8b947cb`, docs `19ce861`) and WB-2 (HEAD) are committed, pushed to `origin/main`, and locally verified; WB-0/WB-1 V8 schema is applied to Layerbase (`v8`). No code change is required for the V7/V8 rollout.

## WB-2 implementation status (2026-12-25, pushed)

- Added YouDemy editor chrome in `frontend/src/components/whiteboards/`: `WhiteboardToolbar.tsx` (back link, title rename, undo/redo, zoom in/out/reset/fit, grid toggle), `WhiteboardToolPalette.tsx` (select, pan, freedraw, eraser, rectangle, diamond, ellipse, line, arrow, text, sticky note, delete selection), `WhiteboardPropertiesPanel.tsx` (contextual stroke/fill/width/fill-style/opacity/text-size controls).
- Extended `canvasAdapter.ts` as the sole Excalidraw boundary: snapshot/style presets, tool switching, sticky-note preset (solid-fill rectangle with bound text editing), selection styling and deletion (including bound text) via `updateScene` with `CaptureUpdateAction`, native Excalidraw shortcut dispatch for undo/redo/zoom (single history stack), grid toggle, and fit-to-content.
- Updated `WhiteboardCanvas.tsx` to enable `zenModeEnabled`, expose `excalidrawAPI`, report scene/state changes with stable callbacks, and keep existing document serialization unchanged.
- Updated `WhiteboardEditorPage.tsx` to compose the editor UI and blank-canvas guidance; title rename uses existing `PATCH /api/whiteboards/{id}`. Canvas autosave/persistence remains out of scope until WB-3.
- Extended `frontend/src/__tests__/whiteboards.test.tsx` with a stateful Excalidraw mock and WB-2 coverage (12 whiteboard tests total).
- Verification (2026-12-25): backend 53 run / 0 failures / 0 errors / 4 Docker-only skips; frontend `typecheck`, `test -- --run` (44 passed across 8 files), and `build` all pass. No backend, migration, or API changes.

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

## Next decision

Get explicit approval before starting WB-3. Do not implement collaboration or later WB stages without approval.

## Relevant files

- `docs/WHITEBOARD_SPEC.md` — WB-0–WB-7 backlog and requirements
- `backend/src/main/resources/db/migration/V8__whiteboards.sql`, `backend/src/main/java/com/youdemy/whiteboard/`
- `frontend/src/components/whiteboards/` (`canvasAdapter.ts`, `WhiteboardCanvas.tsx`, `WhiteboardToolbar.tsx`, `WhiteboardToolPalette.tsx`, `WhiteboardPropertiesPanel.tsx`), `frontend/src/pages/WhiteboardEditorPage.tsx`, `frontend/src/pages/WhiteboardsPage.tsx`, `frontend/src/__tests__/whiteboards.test.tsx`
- `AGENTS.md`, `CURRENT_STATUS.md`, `CHANGELOG.md`, `README.md`, `DEPLOYMENT.md`, `PROGRESS.md`
