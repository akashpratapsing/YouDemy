# NEXT_TASK.md

## Current development objective

Decide whether to start **WB-2 (core canvas editor / toolbars)** from `docs/WHITEBOARD_SPEC.md`. WB-0/WB-1 is committed, pushed (`8b947cb`, docs `19ce861`), locally verified, and applied to the configured Layerbase PostgreSQL database (`v8`). No code change is required for the V7/V8 rollout.

## Verification completed (2026-12-24)

- Layerbase PostgreSQL 19.0 `flyway_schema_history`: V1–V8 applied successfully (`v8`); Flyway startup validated 8 migrations with no checksum errors.
- `whiteboards`: 9 columns including `document_data` JSONB; no `playlist_id`, `video_id`, `note_id`, or `collection_id` columns.
- V7 data: 6 root auto collections for the 6 `user_playlists` rows, 6 playlist video notes associated with the `Spring Boot Full Course 2026` auto collection, `JAVA` collection preserved; `notes` = 8 total (including 2 standalone notes, one in `JAVA` and one unorganized).
- Backend started with `ddl-auto: validate`, `/actuator/health` = `UP`, unauthenticated `GET /api/whiteboards` = `401`.
- Local suite: backend 53 run / 0 failures / 0 errors / 4 Docker-only skips; frontend 37 tests passed, typecheck and build pass.

## Remaining unverified items (require external resources or owner action)

- Docker-only `PostgresMigrationTest` (3) and `V7BackfillMigrationTest` (1) — Docker daemon unavailable locally; the V8 PostgreSQL schema assertions have therefore not run via Testcontainers (real Layerbase schema was checked directly instead).
- `docker compose up --build` stack startup — Docker unavailable locally.
- Live YouTube import/resync with a real `YOUTUBE_API_KEY` — tests mock `YouTubeApiClient`.
- Render dashboard settings and redeployment (`backend` / `frontend` root dirs and `VITE_API_BASE_URL`) — repository owner action; see `DEPLOYMENT.md`.

## Next decision

Get explicit user approval before starting WB-2. Do not implement collaboration or later WB stages without approval.

## Relevant files

- `docs/WHITEBOARD_SPEC.md` — WB-0–WB-7 backlog and requirements
- `backend/src/main/resources/db/migration/V8__whiteboards.sql`, `backend/src/main/java/com/youdemy/whiteboard/`
- `frontend/src/components/whiteboards/`, `frontend/src/pages/WhiteboardEditorPage.tsx`, `frontend/src/pages/WhiteboardsPage.tsx`
- `AGENTS.md`, `CURRENT_STATUS.md`, `CHANGELOG.md`, `README.md`, `DEPLOYMENT.md`, `PROGRESS.md`
