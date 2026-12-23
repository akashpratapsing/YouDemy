# NEXT_TASK.md

## Current development objective

Get explicit user approval to commit/push the whiteboard WB-0/WB-1 implementation (V8 + backend + frontend + docs, locally verified 2026-12-24), then roll out **V7 and V8** together on the configured Layerbase PostgreSQL database and verify the resulting data. Latest committed HEAD is `2de82ab feat(notes): simplify /notes page to Collections view only` on `main` (pushed through `82a7dcb`); Layerbase Flyway is at `v6`.

WB-2 (core canvas editor/toolbars) and later whiteboard stages from `docs/WHITEBOARD_SPEC.md` must **not** start until WB-0/WB-1 are approved.

## Recommended next task

1. Ask for explicit user approval to commit and push the whiteboard working tree (never commit/push without it).
2. With approval, commit the whiteboard WB-0/WB-1 files (no `.env`, credentials, `target/`, `node_modules/`, or `backend/data/youdemy.mv.db`) and push to `origin/main`.
3. Get explicit user approval to start/deploy the backend against Layerbase so Flyway applies `V7__auto_playlist_collections.sql` then `V8__whiteboards.sql` before Hibernate `ddl-auto: validate`.
4. Verify Flyway history (`v8`), whiteboard table/columns/JSONB type and absence of learning-module FKs, V7 auto collections and note associations, and preservation of the pre-existing `JAVA` collection and standalone note against real PostgreSQL.
5. Update `CURRENT_STATUS.md` and `DEPLOYMENT.md` to record V7 and V8 as applied.

## Why this should be done next

- The uncommitted whiteboard code and `V8__whiteboards.sql` are already implemented and pass the local test suite, but Hibernate `ddl-auto: validate` requires V8 to be applied before startup; Layerbase is still at `v6`.
- The committed backend at `2de82ab` already expects `note_collections.playlist_id` and `name_customized`, so V7 must also be applied for a clean deployment of `main`.
- V6 and V7 SQL were previously dry-run (rolled back) against Layerbase with the expected outcome; V8 is additive and shape-checked in `PostgresMigrationTest` (Docker-only path not yet run locally).
- Every other documented pending item (Docker Compose startup, live YouTube import check, Render dashboard settings) depends on Docker/a real API key or owner action outside this repository.

## Relevant files and modules

**Whiteboard WB-0/WB-1 (uncommitted)**
- `docs/WHITEBOARD_SPEC.md`
- `backend/src/main/resources/db/migration/V8__whiteboards.sql`
- `backend/src/main/java/com/youdemy/whiteboard/` (`WhiteboardController`, `WhiteboardService`, `WhiteboardEntity`, `WhiteboardRepository`, DTOs)
- `backend/src/test/java/com/youdemy/whiteboard/WhiteboardIntegrationTest.java`
- `frontend/src/components/whiteboards/` (`WhiteboardCanvas`, `WhiteboardCard`, `canvasAdapter.ts`)
- `frontend/src/pages/WhiteboardsPage.tsx`, `WhiteboardEditorPage.tsx`, `frontend/src/__tests__/whiteboards.test.tsx`
- `frontend/package.json`, `frontend/package-lock.json`, `frontend/src/App.tsx`, `frontend/src/components/layout/Sidebar.tsx`, `frontend/src/hooks/useApi.ts`, `frontend/src/types/api.ts`, `backend/src/test/java/com/youdemy/PostgresMigrationTest.java`

**V7 rollout**
- `backend/src/main/resources/db/migration/V7__auto_playlist_collections.sql`
- `backend/src/main/java/com/youdemy/notes/entity/NoteCollectionEntity.java`
- `backend/src/main/java/com/youdemy/notes/repository/NoteCollectionRepository.java`
- `backend/src/main/java/com/youdemy/notes/service/NoteCollectionService.java` (`ensurePlaylistCollection`, rename customization, collision suffixes)
- `backend/src/main/java/com/youdemy/notes/service/NoteService.java` (`createNote`, `saveVideoNote` auto-assignment)
- `backend/src/main/java/com/youdemy/playlist/service/PlaylistImportService.java` (`doImport`)
- `backend/src/main/java/com/youdemy/playlist/service/PlaylistService.java` (`resync`; `removePlaylist` preservation)
- `backend/src/test/java/com/youdemy/notes/PlaylistCollectionIntegrationTest.java`, `backend/src/test/java/com/youdemy/V7BackfillMigrationTest.java`

**Docs / config**
- `README.md`, `DEPLOYMENT.md`, `PROGRESS.md`, `CURRENT_STATUS.md`, `CHANGELOG.md`, `AGENTS.md`
- `backend/src/main/resources/application.yml` (Flyway + `ddl-auto: validate`), `.env` (gitignored, `DATABASE_URL`)

## Implementation requirements

No new application code is required for the rollout. Preserve the existing guarantees:
- Keep the `(user_id, playlist_id)` partial unique linkage, `name_customized` rename-sync behavior, note auto-assignment rules, and preservation of collections/notes on playlist removal.
- Keep `whiteboards` independent of learning tables, per-user ownership (404 across users), ≤5 MB shape-checked JSONB documents, and `@Version` optimistic locking (409 on stale `expectedVersion`).
- Never edit already-applied Flyway migrations (`V1`–`V6`; `V7`/`V8` once applied).
- Keep `.env` and local H2 data out of Git.
- If any live-database assertion fails after V7/V8, diagnose with a new migration or targeted fix rather than hand-editing production schema/data.

## Dependencies or prerequisites

- Explicit user approval to commit/push the whiteboard working tree and to start/deploy the backend against Layerbase.
- Valid `DATABASE_URL` in the gitignored `.env` (currently configured for Layerbase PostgreSQL 19.0, Flyway at `v6`).
- No Docker required for the local H2 test suite; Docker is required only to run the skipped Testcontainers migration tests (`PostgresMigrationTest`, `V7BackfillMigrationTest`).

## Expected outcome

- Whiteboard WB-0/WB-1 is committed and pushed on `main` (no secrets or local DB files committed).
- Layerbase `flyway_schema_history` reports `v8` with success and identical checksums for V1–V6.
- `whiteboards` exists with `document_data` JSONB, all 9 expected columns, and no `playlist_id`, `video_id`, `note_id`, or `collection_id` columns.
- `note_collections` has `playlist_id` and `name_customized`; 6 root auto collections exist (one per existing `user_playlists` row); 6 existing playlist video notes are associated with the `Spring Boot Full Course 2026` auto collection; the `JAVA` collection and standalone note remain unchanged.
- Backend startup succeeds with `ddl-auto: validate` and `/actuator/health` returns `UP`.

## Acceptance criteria

- [x] Backend: 53 tests run, 0 failures, 0 errors (4 Docker-only skips); `./mvnw.cmd package` passed previously.
- [x] Frontend: 37 tests passed across 8 files; `npm run typecheck` and `npm run build` succeed.
- [ ] Whiteboard WB-0/WB-1 committed and pushed with explicit user approval.
- [ ] Layerbase Flyway history shows `v8` applied successfully with identical checksums for V1–V6.
- [ ] Live DB verification confirms `whiteboards` schema and the V7 data expectations above (6 auto collections, 6 associated playlist notes, `JAVA` collection and standalone note untouched, no duplicate notes or collections).
- [ ] `CURRENT_STATUS.md` and `DEPLOYMENT.md` updated to reflect V7 and V8 as applied.

## Testing requirements

- Local regression: `cd backend && ./mvnw.cmd package` and `cd frontend && npm test && npm run typecheck && npm run build`.
- Real-PostgreSQL verification after deployment (read-only SQL against Layerbase):
  - `SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;`
  - `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'whiteboards' ORDER BY ordinal_position;`
  - `SELECT user_id, playlist_id, name, name_customized, parent_id FROM note_collections ORDER BY name;`
  - `SELECT n.id, n.title, n.collection_id, c.name FROM notes n LEFT JOIN note_collections c ON c.id = n.collection_id ORDER BY n.created_at;`
  - Confirm no duplicate `(user_id, playlist_id)` auto collections and `notes` count remains 7.
- If Docker becomes available, additionally run `./mvnw.cmd test` so `PostgresMigrationTest` and `V7BackfillMigrationTest` execute against Testcontainers PostgreSQL 16.

## Potential risks

- **Deployment ordering**: starting the backend without V7/V8 applied relies on Flyway running before Hibernate validation; if Flyway is disabled or fails, startup will fail schema validation.
- **Partial migration failure**: V7 is not transactional across DDL and the DO-block on all PostgreSQL versions; if interrupted, re-run Flyway repair/migration only with user approval and verify the counted collections/notes first.
- **Shared playlist renames**: `PlaylistService.resync` updates the shared `playlists.title`; each user's auto collection syncs on that user's own resync/import unless `name_customized = true` — expected behavior, but worth confirming with the user if cross-user immediate sync is desired later.
- **Unverified Testcontainers path**: `PostgresMigrationTest` and `V7BackfillMigrationTest` have not run locally because Docker is unavailable; live Layerbase verification is the primary safety net.
- **Local H2 state**: `backend/data/youdemy.mv.db` was generated from entities with `ddl-auto: update`; it must not be committed or used to infer PostgreSQL migration behavior.
