# CURRENT_STATUS.md

Verified against the source tree, test runs, and the configured Layerbase PostgreSQL database on **2026-12-22**. For agent rules see `AGENTS.md`; for the immediate next step see `NEXT_TASK.md`; for verified history see `CHANGELOG.md`.

## Development stage

Feature-complete learning tracker (playlists, progress, independent notes, hierarchical note collections) with **automatic per-playlist root collections committed and pushed, awaiting database rollout**. Latest commit: `82a7dcb docs: reflect V7 commit and push status` (following V7 implementation `fc154c7`, 2026-12-22) on `main`, pushed to `origin/main`. An uncommitted frontend change simplifies `/notes` to the Collections view only.

## Completed features (verified in source)

- **Auth**: register, login, `/api/auth/me`; BCrypt, stateless Spring Security, HS384 JWT, per-user isolation via `UserService.currentUserId()` and `PlaylistAccessService`.
- **Playlists & YouTube integration**: URL parsing, Data API v3 metadata/videos/durations with retry and pagination, shared `playlists`/`videos` rows, per-user `user_playlists`, per-YouTube-ID import lock, duplicate import handling, manual resync, library removal, last-watched/resume.
- **Progress & dashboard**: idempotent complete/uncomplete, progress summary, stats, continue-learning, recently watched, completed activity.
- **Independent notes**: `STANDALONE`/`PLAYLIST`/`VIDEO` sources, structured TipTap/ProseMirror JSON plus legacy HTML, `@Version` optimistic locking (409 on stale write), source snapshots, detach, delete, search/filter/sort/pagination (`GET /api/notes/groups` remains on the API), playlist-scoped ordering and reorder.
- **Hierarchical note collections (V6, committed)**: user-owned tree, unlimited nesting, case-insensitive unique sibling names, cycle prevention in service and PostgreSQL trigger, note assign/move/unassign, safe deletion (reparent direct children, unassign direct notes, never delete notes), Collections explorer in `frontend/src/components/notes/CollectionExplorer.tsx` with breadcrumbs/search. `/notes` always opens the Collections explorer (By playlist view removed); `?view=collections&collection=<uuid>` remains supported for existing links.
- **Automatic playlist collections (V7, committed & pushed in `fc154c7`)**: one stable root collection per `(user_id, playlist_id)` via `NoteCollectionService.ensurePlaylistCollection`; import/re-import/resync create or reuse it; resync syncs its name unless `name_customized = true` (set by explicit collection rename); `NoteService.createNote` and `saveVideoNote` auto-assign new playlist/video notes when no collection was chosen, while standalone notes stay unorganized and explicit `collectionId`/`PATCH /api/notes/{id}/collection` win; removing a playlist preserves collections, nested folders, and notes, and re-import reuses the same collection ID; V7 migration backfills existing playlists and unorganized playlist notes.
- **Frontend/infra**: responsive dashboard/library/learning/notes/settings pages, light/dark theme, TanStack Query hooks, Axios token/error handling, lazy routes, Dockerfiles, Nginx SPA fallback, Compose, `.env.example`, file-backed H2 `local` profile.

## Partially implemented / unverified features

- **V7 deployment**: code, migration, and new tests are committed and pushed in `fc154c7`, but V7 is not yet applied to the configured Layerbase database. V6 is applied there (see Database status).
- **Testcontainers migration tests**: `PostgresMigrationTest` (3 tests) and `V7BackfillMigrationTest` (1 test) are written but skipped locally because Docker is unavailable; real Docker/PostgreSQL execution is not locally verified.
- **Docker Compose stack**: `docker compose --env-file .env.example config --quiet` validates, but the stack has not been built or started here.
- **Live YouTube import**: `YouTubeRestClient` is implemented, but live import/resync with a real API key has not been executed in this environment; tests mock `YouTubeApiClient`.
- **Render deployment settings**: documented in `DEPLOYMENT.md`, but applying dashboard settings and redeploying is the repository owner's responsibility.
- **Auto-collection linkage visibility**: `NoteCollectionDto` (`backend/src/main/java/com/youdemy/notes/dto/NoteCollectionDto.java`) intentionally exposes only `id`, `parentId`, `name`, `noteCount`, `totalNoteCount`, `createdAt`, `updatedAt`; `playlist_id` and `name_customized` are not exposed to the frontend. The UI therefore does not visually label auto collections.

## Pending features

No new feature is currently in progress beyond finishing the V7 rollout described in `NEXT_TASK.md`. There is no documented backlog of additional product features in the repository.

## Known bugs

- None known in implemented application code. Previously fixed issues are recorded in `PROGRESS.md` (e.g. V2 `created_at`, `PlaylistSummaryProjection` count type, frontend conflict detection).
- **Documentation discrepancy found during this inspection**: `README.md`, `DEPLOYMENT.md`, and `PROGRESS.md` claimed V6 was pending/only dry-run verified, while the Layerbase database has Flyway `v6` recorded as successful. Those statements are corrected in this documentation pass.

## Technical debt / operational limitations

- Import locking uses a JVM-local `ConcurrentHashMap<String, ReentrantLock>`; horizontal scaling would need a distributed lock or DB constraint strategy.
- Single HS384 JWT with configurable lifetime (`JWT_ACCESS_MINUTES`, default 1440), no refresh tokens or server-side revocation; logout is client-side token removal.
- `PlaylistService.resync` calls `ensurePlaylistCollection` for the requesting user only; other users sharing the same playlist row see their auto-collection name updated when they next import/resync.
- `NoteCollectionService.uniqueSiblingName` caps numeric collision suffixes at 1000; auto collection names follow the auto collection's current parent if moved.
- Redis in `docker-compose.yml` (`cache` profile) is unused by application code.
- Testcontainers pins `postgres:16-alpine` while the configured Layerbase database runs PostgreSQL 19.0.
- `backend/data/youdemy.mv.db` (file-backed H2 local data) exists in the working tree and is gitignored; do not commit or delete it without confirmation.

## Existing test status (executed 2026-12-22)

Backend (`cd backend && ./mvnw.cmd test`): **48 tests run, 0 failures, 0 errors, 4 skipped** (skipped = Docker-only `PostgresMigrationTest` 3 + `V7BackfillMigrationTest` 1).
- `AuthIntegrationTest` 5, `DatabaseUrlEnvironmentPostProcessorTest` 7, `EnvFileImportTest` 1, `NoteCollectionIntegrationTest` 6, `NotesIntegrationTest` 9, `PlaylistCollectionIntegrationTest` 6, `PlaylistIntegrationTest` 7, `YouTubeUrlParserTest` 3.
- `./mvnw.cmd package` passed previously with the same results.

Frontend (`cd frontend && npm run -s test -- --run`, `npm run -s typecheck`, `npm run -s build`): **32 tests passed across 7 files** (after the collections-only Notes page change), TypeScript check and production build succeed (React Router future-flag warnings in test stderr only).

## Database and migration status

Configured Layerbase PostgreSQL (`DATABASE_URL` in gitignored `.env`, PostgreSQL 19.0): `flyway_schema_history` shows **V1–V6 applied successfully**; `notes` = 7 rows, `user_playlists` = 6 rows, `note_collections` has V6 columns only (`id`, `user_id`, `parent_id`, `name`, `created_at`, `updated_at`). `V7` columns `playlist_id` and `name_customized` and the partial unique index `(user_id, playlist_id) WHERE playlist_id IS NOT NULL` are **not applied**.

V6 + V7 SQL were executed in a **rolled-back dry run** against that database on 2026-12-22: 6 existing user playlists produced 6 root auto collections, all 6 existing playlist video notes were associated with the `Spring Boot Full Course 2026` collection, and the pre-existing `JAVA` collection plus its standalone note were untouched. No changes were committed by the dry run.

Migrations on disk: `V1__initial_schema.sql`, `V2__add_created_at_to_user_video_progress.sql`, `V3__independent_notes.sql`, `V4__playlist_notes.sql`, `V5__note_ordering.sql`, `V6__note_collections.sql`, `V7__auto_playlist_collections.sql` (V7 committed in `fc154c7`).

## Deployment status

- Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`), `frontend/nginx.conf`, and `docker-compose.yml` are committed; Render settings are documented in `DEPLOYMENT.md`.
- The committed backend at `f3649b1` matches V6 and can run against the Layerbase database at `v6`.
- The committed backend at `fc154c7` (V7) expects V7 columns (`ddl-auto: validate`), so it must be deployed with V7 Flyway migration applied (Flyway runs before Hibernate validation on startup).
- Frontend needs no changes for V7 (collections UI already committed in `f3649b1`); Render frontend build arg `VITE_API_BASE_URL` must point to the deployed backend `/api`.

## Important implementation decisions

- Collections are organizational only; no `NoteSourceType.COLLECTION`, and `source_type`, `video_id`, `source_playlist_id`, snapshots, detach behavior, and playlist-scoped `position` are unchanged.
- V6 deletion policy: delete only the targeted collection, reparent direct children (rejecting reparent name conflicts), unassign direct notes; never delete notes or children.
- V7 linkage on `note_collections` (`playlist_id` + `name_customized`) with a partial unique index; collections remain user-owned because playlist metadata is shared. `ON DELETE SET NULL` preserves collections if a shared playlist row is deleted externally.
- Auto collections start root-level; moving one preserves linkage and resync uses its current parent. Explicit rename (`PUT /api/note-collections/{id}`) sets `name_customized = true`; deleting the auto collection removes linkage so re-import/resync recreates one.
- Backfill updates only `notes.collection_id` for unorganized notes whose `source_playlist_id` or `video.playlist_id` matches a `user_playlists` association; root name collisions get numeric ` (n)` suffixes.

## Unfinished work / rollout

V7 code, tests, migration, and the five agent documentation files are committed in `fc154c7` and pushed to `origin/main`. The working tree currently contains the uncommitted collections-only Notes page change (`frontend/src/pages/NotesPage.tsx`, `NoteEditorPage.tsx`, `hooks/useApi.ts`, two test files, and documentation updates).

Remaining work is committing/pushing that UI simplification (with user confirmation) and deployment/verification against the live database (V7 not yet recorded by Flyway, Docker-only tests skipped, Compose/live YouTube/Render checks pending). See `NEXT_TASK.md` for the recommended next action.
