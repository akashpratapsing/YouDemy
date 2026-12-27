# CURRENT_STATUS.md

Verified against the source tree, local test runs (2026-12-23/24, 2026-12-25, 2026-12-26, and 2026-12-27), and the configured Layerbase PostgreSQL database (last checked 2026-12-24). For agent rules see `AGENTS.md`; for the immediate next step see `NEXT_TASK.md`; for verified history see `CHANGELOG.md`.

## Development stage

Feature-complete learning tracker (playlists, progress, independent notes, hierarchical note collections, collections-only `/notes` page) with **whiteboard WB-0/WB-1 foundation and dashboard CRUD implemented, locally verified, pushed, and applied to Layerbase (`v8`)**, **WB-2 core canvas editing implemented, locally verified, and pushed (`743e6e6`)**, **WB-3 autosave and persistence implemented, locally verified, and committed (`7a0925d`, `c55e831`)**, **WB-4 structured diagramming committed and pushed (`598698c`)**, and **WB-5 layers/alignment committed and pushed (`0133642`)** with independent-review fixes uncommitted in the working tree. Latest commit: `0133642 feat(whiteboards): add WB-5 layers and alignment` (HEAD) on `main`.

## Completed features (verified in source)

- **Auth**: register, login, `/api/auth/me`; BCrypt, stateless Spring Security, HS384 JWT, per-user isolation via `UserService.currentUserId()` and `PlaylistAccessService`.
- **Playlists & YouTube integration**: URL parsing, Data API v3 metadata/videos/durations with retry and pagination, shared `playlists`/`videos` rows, per-user `user_playlists`, per-YouTube-ID import lock, duplicate import handling, manual resync, library removal, last-watched/resume.
- **Progress & dashboard**: idempotent complete/uncomplete, progress summary, stats, continue-learning, recently watched, completed activity.
- **Independent notes**: `STANDALONE`/`PLAYLIST`/`VIDEO` sources, structured TipTap/ProseMirror JSON plus legacy HTML, `@Version` optimistic locking (409 on stale write), source snapshots, detach, delete, search/filter/sort/pagination (`GET /api/notes/groups` remains on the API), playlist-scoped ordering and reorder.
- **Hierarchical note collections (V6, committed)**: user-owned tree, unlimited nesting, case-insensitive unique sibling names, cycle prevention in service and PostgreSQL trigger, note assign/move/unassign, safe deletion (reparent direct children, unassign direct notes, never delete notes), Collections explorer in `frontend/src/components/notes/CollectionExplorer.tsx` with breadcrumbs/search. `/notes` always opens the Collections explorer (By playlist view removed); `?view=collections&collection=<uuid>` remains supported for existing links.
- **Automatic playlist collections (V7, committed & pushed in `fc154c7`)**: one stable root collection per `(user_id, playlist_id)` via `NoteCollectionService.ensurePlaylistCollection`; import/re-import/resync create or reuse it; resync syncs its name unless `name_customized = true` (set by explicit collection rename); `NoteService.createNote` and `saveVideoNote` auto-assign new playlist/video notes when no collection was chosen, while standalone notes stay unorganized and explicit `collectionId`/`PATCH /api/notes/{id}/collection` win; removing a playlist preserves collections, nested folders, and notes, and re-import reuses the same collection ID; V7 migration backfills existing playlists and unorganized playlist notes.
- **Whiteboards WB-0/WB-1 (committed & pushed in `8b947cb`, locally verified)**: independent module with V8 `whiteboards` table (JSONB `document_data`, `@Version`, no learning FKs), `WhiteboardController`/`Service`/`Repository`/`Entity`/DTOs enforcing per-user ownership and ≤5 MB shape-checked documents, `/whiteboards` dashboard (create/open/rename/duplicate/delete, search, sort, grid/list), lazy `/whiteboards/:whiteboardId` editor shell with a minimal Excalidraw canvas prototype behind `canvasAdapter.ts` (`@excalidraw/excalidraw@0.18.1`, MIT), and TanStack Query hooks.
- **Whiteboards WB-2 (pushed)**: YouDemy-styled editor chrome around Excalidraw 0.18.1 zen canvas (`WhiteboardToolbar`, `WhiteboardToolPalette`, `WhiteboardPropertiesPanel`), infinite pan/zoom with zoom in/out/reset/fit and grid toggle, freehand drawing, individual element eraser, rectangle/diamond/ellipse/line/arrow/text/sticky-note tools, selection/move/resize/delete, contextual stroke/fill/width/fill-style/opacity/text-size controls for new and selected elements, blank-canvas guidance, and single native Excalidraw history for undo/redo. Canvas-engine calls stay isolated in `canvasAdapter.ts`; board rename uses existing `PATCH /api/whiteboards/{id}`.
- **Whiteboards WB-3 (committed in `7a0925d` and `c55e831`, locally verified)**: Document serialization/restoration (elements, files, viewport `scrollX`/`scrollY`/`zoom`, background/grid state) with meaningful-change fingerprinting (`getDocumentContentFingerprint`) that ignores tool/menu/selection UI noise; `useWhiteboardAutosave` hook with 1.5s debounce, serialized in-flight save queuing, `expectedVersion` optimistic locking, HTTP `409` conflict recovery (preserving local edits, fetching server board, offering reload or explicit overwrite), toolbar save-status indicator with Retry/Reload, navigation protection (`beforeunload` + back-button confirmation when unsaved), and per-user/per-board `localStorage` draft recovery. `UpdateWhiteboardRequest` also accepts optional `thumbnailUrl`.
- **Whiteboards WB-4 (committed & pushed in `598698c`, locally verified)**: Genuine Excalidraw-bound connectors in `canvasAdapter.ts` (`startBinding`/`endBinding` + shape `boundElements`, straight/curved/elbowed geometry, direction/arrowheads, stroke color/width, geometry refresh on node movement, safe deletion of connected shapes), hierarchical mind maps in `mindMapService.ts` using Excalidraw-native shapes with bound text and bound arrows plus `customData` hierarchy metadata (`role`, `rootId`, `parentId`, `level`, `childId`), `WhiteboardMindMapBar.tsx` actions (Start Mind Map, Add Child, Add Sibling, Add Parent, Auto-layout, Connect Selected Shapes), `Tab`/`Enter` shortcuts suppressed while editing text or interacting with inputs/textareas/contenteditable, connector appearance controls in `WhiteboardPropertiesPanel.tsx`, mind-map-aware deletion, deterministic auto-layout, and persistence/undo-redo through WB-3 autosave and Excalidraw native history (`CaptureUpdateAction.IMMEDIATELY`).
- **Whiteboards WB-5 (committed & pushed in `0133642`; independent-review fixes uncommitted, locally verified)**: Dedicated `WhiteboardLayersPanel` with top-first layers, multi-selection, rename, drag/drop and stack actions, native locking, reversible visibility with per-layer and Show All restore, safe deletion, native grouping/ungrouping, and collapsible mind-map hierarchy; contextual arrangement toolbar with six alignments, horizontal/vertical distribution and equal spacing, group controls, stacking, lock, and hide. Rotation-aware bounding boxes and bound-text/connector-aware movement preserve Excalidraw IDs, bindings, metadata, order, history, and WB-3 autosave. Uses Excalidraw's `getSceneElementsIncludingDeleted()` so hidden elements survive edits, serialization, fingerprinting, and reload. Follow-up review fixes preserve soft-hidden layers during forward/backward reorder, exclude bound arrows and locked elements from alignment units, re-establish bound-text links when showing hidden containers after reload, rely on Excalidraw's `syncInvalidIndices` instead of reindexing every element, and count logical units/visible rows for capabilities and hidden count. Removed the now-unused `fractional-indexing` direct dependency. No backend, API, or migration changes.
- **Frontend/infra**: responsive dashboard/library/learning/notes/settings/whiteboards pages, light/dark theme, TanStack Query hooks, Axios token/error handling, lazy routes, Dockerfiles, Nginx SPA fallback, Compose, `.env.example`, file-backed H2 `local` profile.

## Partially implemented / unverified features

- **Testcontainers migration tests**: `PostgresMigrationTest` (3 tests) and `V7BackfillMigrationTest` (1 test) are written but skipped locally because Docker is unavailable; real Docker/PostgreSQL execution is not locally verified.
- **Docker Compose stack**: `docker compose --env-file .env.example config --quiet` validates, but the stack has not been built or started here.
- **Live YouTube import**: `YouTubeRestClient` is implemented, but live import/resync with a real API key has not been executed in this environment; tests mock `YouTubeApiClient`.
- **Render deployment settings**: documented in `DEPLOYMENT.md`, but applying dashboard settings and redeploying is the repository owner's responsibility.
- **Auto-collection linkage visibility**: `NoteCollectionDto` (`backend/src/main/java/com/youdemy/notes/dto/NoteCollectionDto.java`) intentionally exposes only `id`, `parentId`, `name`, `noteCount`, `totalNoteCount`, `createdAt`, `updatedAt`; `playlist_id` and `name_customized` are not exposed to the frontend. The UI therefore does not visually label auto collections.

## Pending features

Per `docs/WHITEBOARD_SPEC.md`, WB-6 (PNG/SVG/PDF export) and WB-7 (stabilization) remain; WB-4 (`598698c`) and WB-5 (`0133642`) are committed and pushed, with WB-5 review fixes pending in the working tree.

## Known bugs

- None known in implemented application code. Previously fixed issues are recorded in `PROGRESS.md` (e.g. V2 `created_at`, `PlaylistSummaryProjection` count type, frontend conflict detection).

## Technical debt / operational limitations

- Import locking uses a JVM-local `ConcurrentHashMap<String, ReentrantLock>`; horizontal scaling would need a distributed lock or DB constraint strategy.
- Single HS384 JWT with configurable lifetime (`JWT_ACCESS_MINUTES`, default 1440), no refresh tokens or server-side revocation; logout is client-side token removal.
- `PlaylistService.resync` calls `ensurePlaylistCollection` for the requesting user only; other users sharing the same playlist row see their auto-collection name updated when they next import/resync.
- `NoteCollectionService.uniqueSiblingName` caps numeric collision suffixes at 1000; auto collection names follow the auto collection's current parent if moved.
- Redis in `docker-compose.yml` (`cache` profile) is unused by application code.
- Testcontainers pins `postgres:16-alpine` while the configured Layerbase database runs PostgreSQL 19.0.
- `backend/data/youdemy.mv.db` (file-backed H2 local data) exists in the working tree and is gitignored; do not commit or delete it without confirmation.

## Existing test status (executed 2026-12-27 with WB-5 and review fixes)

Backend (`./mvnw.cmd -q test`): **53 tests run, 0 failures, 0 errors, 4 skipped** (skipped = Docker-only `PostgresMigrationTest` 3 + `V7BackfillMigrationTest` 1; WB-5 has no backend changes).
- `AuthIntegrationTest` 5, `DatabaseUrlEnvironmentPostProcessorTest` 7, `EnvFileImportTest` 1, `NoteCollectionIntegrationTest` 6, `NotesIntegrationTest` 9, `PlaylistCollectionIntegrationTest` 6, `PlaylistIntegrationTest` 7, `WhiteboardIntegrationTest` 5, `YouTubeUrlParserTest` 3.

Frontend (`npm run -s typecheck`, `npm run -s test -- --run`, `npm run -s build` from `frontend/`): **78 tests passed across 11 files**, TypeScript check and production build succeed (React Router future-flag warnings in test stderr and Vite chunk-size warnings only).
- `auth.test.tsx` 5, `learning.test.tsx` 6, `notes.test.tsx` 3, `notesDashboard.test.tsx` 8, `noteCollections.test.tsx` 3, `playlistNotes.test.tsx` 3, `playlists.test.tsx` 4.
- `whiteboards.test.tsx` 20 (dashboard CRUD, WB-2 editor/styles/shortcuts, WB-3 serialization, debouncing, in-flight queuing, error/retry, 409 conflict, `beforeunload`, local recovery, and WB-5 contextual layer/alignment controls).
- `whiteboardLayers.test.ts` 11 (top-first layer entries, rename/order/lock/delete, hidden persistence and restore, real deletion distinction, native grouping, six alignments, rotated bounds, connector preservation, distribution, hidden-layer preservation on reorder, connected-shape alignment/distribution, bound-label restoration after reload, locked-element protection, and logical-unit capabilities).
- `mindMapService.test.ts` 10 (bindings, geometry, style/direction updates, move-following via `refreshBoundArrowGeometry`, safe deletion, root/child/sibling/parent, multi-level hierarchy, reparenting, deterministic auto-layout, serialization/deserialization).
- `whiteboardMindMap.test.tsx` 5 (toolbar hierarchy actions, `Tab`/`Enter` shortcuts and editable-target guards, connector creation/styling/safe deletion with `IMMEDIATELY` history capture, WB-3 autosave + reload restoration of `customData`/bindings, native undo/redo dispatch).

Unverified WB-4 caveat: tests use a stateful Excalidraw mock; interactive connector-move behavior in a real browser has not been exercised here.
Unverified WB-5 caveat: drag/drop and canvas interaction were tested through component/adapter mocks; a real-browser pass on large boards has not been run. No Playwright runner is configured in the repository and the Python Playwright Chromium binary was absent in this environment.

## Database and migration status

Configured Layerbase PostgreSQL (`DATABASE_URL` in gitignored `.env`, PostgreSQL 19.0), verified read-only on **2026-12-24**: `flyway_schema_history` shows **V1–V8 applied successfully** (`v8`, checksums validated by Flyway on backend startup). `user_playlists` = 6 rows; `note_collections` = 7 rows (6 root auto collections linked to `(user_id, playlist_id)` plus the pre-existing `JAVA` collection); `notes` = 8 rows (6 playlist video notes in the `Spring Boot Full Course 2026` auto collection, 1 standalone note in `JAVA`, 1 unorganized standalone note). `whiteboards` exists with 9 columns (`id`, `user_id`, `title`, `document_data` JSONB, `thumbnail_url`, `is_favorite`, `version`, `created_at`, `updated_at`) and no learning-module foreign keys.

V6 + V7 SQL were previously executed in a rolled-back dry run on 2026-12-22 with matching results; on 2026-12-24 Flyway confirmed V7 and V8 applied. Starting the current backend against Layerbase succeeded with `ddl-auto: validate`, Flyway reported `Schema "public" is up to date`, `/actuator/health` returned `UP`, and unauthenticated `GET /api/whiteboards` returned `401`.

Migrations on disk: `V1__initial_schema.sql`, `V2__add_created_at_to_user_video_progress.sql`, `V3__independent_notes.sql`, `V4__playlist_notes.sql`, `V5__note_ordering.sql`, `V6__note_collections.sql`, `V7__auto_playlist_collections.sql` (committed in `fc154c7`), `V8__whiteboards.sql` (committed in `8b947cb`).

## Deployment status

- Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`), `frontend/nginx.conf`, and `docker-compose.yml` are committed; Render settings are documented in `DEPLOYMENT.md`.
- The committed backend at `19ce861` (V7 + V8) was started against the Layerbase database at `v8`, passed `ddl-auto: validate`, and served `/actuator/health` `UP`.
- Frontend needs no changes for V7 (collections UI already committed in `f3649b1`); Render frontend build arg `VITE_API_BASE_URL` must point to the deployed backend `/api`.

## Important implementation decisions

- Collections are organizational only; no `NoteSourceType.COLLECTION`, and `source_type`, `video_id`, `source_playlist_id`, snapshots, detach behavior, and playlist-scoped `position` are unchanged.
- V6 deletion policy: delete only the targeted collection, reparent direct children (rejecting reparent name conflicts), unassign direct notes; never delete notes or children.
- V7 linkage on `note_collections` (`playlist_id` + `name_customized`) with a partial unique index; collections remain user-owned because playlist metadata is shared. `ON DELETE SET NULL` preserves collections if a shared playlist row is deleted externally.
- Auto collections start root-level; moving one preserves linkage and resync uses its current parent. Explicit rename (`PUT /api/note-collections/{id}`) sets `name_customized = true`; deleting the auto collection removes linkage so re-import/resync recreates one.
- Backfill updates only `notes.collection_id` for unorganized notes whose `source_playlist_id` or `video.playlist_id` matches a `user_playlists` association; root name collisions get numeric ` (n)` suffixes.

## Unfinished work / rollout

V7, the collections-only `/notes` UI, whiteboard WB-0/WB-1 (V8 + backend + frontend + spec/docs), WB-2 core canvas editing, WB-3 autosave and persistence, WB-4 structured diagramming and mind maps, and WB-5 layers and alignment are committed and pushed (`fc154c7`, `82a7dcb`, `2de82ab`, `8b947cb`, `743e6e6`, `7a0925d`, `c55e831`, `598698c`, `0133642`); WB-5 independent-review fixes are verified in the working tree and uncommitted.

V7 and V8 are applied and verified on Layerbase (`v8`). Remaining unverified items are Docker-only Testcontainers migration tests, Compose stack startup, live YouTube import/resync, and Render dashboard settings/redeploy. See `NEXT_TASK.md` for the recommended next action.
