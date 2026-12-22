# NEXT_TASK.md

## Current development objective

Finish the V7 **automatic per-playlist root Note Collections** feature and get it safely recorded in the configured Layerbase PostgreSQL database. The feature is implemented and locally verified in the working tree, but remains uncommitted and V7 is not yet applied to the live database.

This objective follows directly from `PROGRESS.md` ("Git changes staged/committed and pushed after final regression pass — pending user confirmation") and `DEPLOYMENT.md` (Flyway V7 to be applied on the next backend startup).

## Recommended next task

**Commit the V7 changes (after user confirmation), deploy/start the backend so Flyway applies V7, and verify the resulting database state and behavior.**

Order of execution:
1. Get explicit user confirmation to commit/push the uncommitted V7 work; exclude `.env` and `backend/data/youdemy.mv.db` (both gitignored).
2. Run the final regression pass (backend tests/package, frontend typecheck/tests/build).
3. Commit and push the V7 implementation and the agent documentation files.
4. Start/deploy the backend against Layerbase so Flyway applies `V7__auto_playlist_collections.sql` before Hibernate `ddl-auto: validate`.
5. Verify Flyway history (`v7`), auto collections, note associations, and preservation of the pre-existing `JAVA` collection and standalone note against real PostgreSQL.

## Why this should be done next

- The current uncommitted backend code already expects `note_collections.playlist_id` and `name_customized` while the live database is at `v6`; leaving this state unresolved blocks a clean deployment of the latest backend.
- V6 and V7 SQL have already been dry-run (rolled back) against Layerbase with the expected outcome, so the risk of applying V7 is low and the remaining work is rollout/verification, not new design.
- Every other documented pending item (Docker Compose startup, live YouTube import check, Render dashboard settings) depends on Docker/a real API key or owner action outside this repository; completing V7 rollout is the only immediately actionable engineering step.

## Relevant files and modules

**Migration & entity/repository**
- `backend/src/main/resources/db/migration/V7__auto_playlist_collections.sql`
- `backend/src/main/java/com/youdemy/notes/entity/NoteCollectionEntity.java`
- `backend/src/main/java/com/youdemy/notes/repository/NoteCollectionRepository.java`

**Services**
- `backend/src/main/java/com/youdemy/notes/service/NoteCollectionService.java` (`ensurePlaylistCollection`, rename customization, collision suffixes)
- `backend/src/main/java/com/youdemy/notes/service/NoteService.java` (`createNote`, `saveVideoNote` auto-assignment)
- `backend/src/main/java/com/youdemy/playlist/service/PlaylistImportService.java` (`doImport`)
- `backend/src/main/java/com/youdemy/playlist/service/PlaylistService.java` (`resync`; `removePlaylist` preservation)

**Tests**
- `backend/src/test/java/com/youdemy/notes/PlaylistCollectionIntegrationTest.java`
- `backend/src/test/java/com/youdemy/V7BackfillMigrationTest.java`
- `backend/src/test/java/com/youdemy/PostgresMigrationTest.java`

**Docs / config**
- `README.md`, `DEPLOYMENT.md`, `PROGRESS.md`, `CURRENT_STATUS.md`, `CHANGELOG.md`, `AGENTS.md`
- `backend/src/main/resources/application.yml` (Flyway + `ddl-auto: validate`), `.env` (gitignored, `DATABASE_URL`)

## Implementation requirements

No new application code is required. The task is to preserve and roll out the existing V7 implementation without weakening its guarantees:
- Keep the `(user_id, playlist_id)` partial unique linkage, `name_customized` rename-sync behavior, note auto-assignment rules, and preservation of collections/notes on playlist removal.
- Never edit already-applied Flyway migrations (`V1`–`V6`; `V7` once applied).
- Keep `.env` and local H2 data out of Git.
- If any live-database assertion fails after V7, diagnose with a new migration or targeted fix rather than hand-editing production schema/data.

## Dependencies or prerequisites

- User approval to commit/push and to start/deploy the backend against Layerbase.
- Valid `DATABASE_URL` in the gitignored `.env` (currently configured for Layerbase PostgreSQL 19.0, Flyway at `v6`).
- No Docker required for the local H2 test suite; Docker is required only to run the skipped Testcontainers migration tests.

## Expected outcome

- V7 committed and pushed alongside the V6 baseline (`f3649b1`).
- Layerbase `flyway_schema_history` reports `v7` with success.
- `note_collections` has `playlist_id` and `name_customized`; 6 root auto collections exist (one per existing `user_playlists` row); 6 existing playlist video notes are associated with the `Spring Boot Full Course 2026` auto collection; the `JAVA` collection and standalone note remain unchanged.
- Backend startup succeeds with `ddl-auto: validate` and `/actuator/health` returns `UP`.

## Acceptance criteria

- [ ] All V7 files and the agent documentation are committed to `main` and pushed (no secrets or local DB files committed).
- [ ] Backend: 48 tests run, 0 failures, 0 errors (4 Docker-only skips); `./mvnw.cmd package` succeeds.
- [ ] Frontend: 30 tests passed, `npm run typecheck` and `npm run build` succeed.
- [ ] Layerbase Flyway history shows `v7` applied successfully with identical checksums for V1–V6.
- [ ] Live DB verification matches the earlier rolled-back dry-run result (6 auto collections, 6 associated playlist notes, `JAVA` collection and standalone note untouched, no duplicate notes or collections).
- [ ] `CURRENT_STATUS.md` and `DEPLOYMENT.md` updated to reflect V7 as applied.

## Testing requirements

- Local regression: `cd backend && ./mvnw.cmd package` and `cd frontend && npm test && npm run typecheck && npm run build`.
- Real-PostgreSQL verification after deployment (read-only SQL against Layerbase):
  - `SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;`
  - `SELECT user_id, playlist_id, name, name_customized, parent_id FROM note_collections ORDER BY name;`
  - `SELECT n.id, n.title, n.collection_id, c.name FROM notes n LEFT JOIN note_collections c ON c.id = n.collection_id ORDER BY n.created_at;`
  - Confirm no duplicate `(user_id, playlist_id)` auto collections and `notes` count remains 7.
- If Docker becomes available, additionally run `./mvnw.cmd test` so `PostgresMigrationTest` and `V7BackfillMigrationTest` execute against Testcontainers PostgreSQL 16.

## Potential risks

- **Deployment ordering**: starting the uncommitted V7 backend without V7 applied relies on Flyway running before Hibernate validation; if Flyway is disabled or fails, startup will fail schema validation.
- **Partial migration failure**: V7 is not transactional across DDL and the DO-block on all PostgreSQL versions; if interrupted, re-run Flyway repair/migration only with user approval and verify the counted collections/notes first.
- **Shared playlist renames**: `PlaylistService.resync` updates the shared `playlists.title`; each user's auto collection syncs on that user's own resync/import unless `name_customized = true` — expected behavior, but worth confirming with the user if cross-user immediate sync is desired later.
- **Unverified Testcontainers path**: `V7BackfillMigrationTest` has not run locally because Docker is unavailable; live Layerbase verification is the primary safety net.
- **Local H2 state**: `backend/data/youdemy.mv.db` was generated from entities with `ddl-auto: update`; it must not be committed or used to infer PostgreSQL migration behavior.
