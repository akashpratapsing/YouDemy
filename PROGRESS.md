# YouDemy – Implementation Progress

Last updated: 2026-12-29 (see `CURRENT_STATUS.md` for live status)

## Project Plan

1. **Foundation** – Monorepo layout, Maven/Java 21 backend, Vite/React/TypeScript frontend, PostgreSQL + Flyway, Docker Compose, shared API contract.
2. **Authentication** – Registration, login, JWT access tokens, BCrypt, Spring Security, protected routes, `/api/auth/me`.
3. **Playlist import** – URL parser, YouTube Data API v3 client, persistence, shared-playlist reuse, manual resync.
4. **Progress** – Idempotent complete/uncomplete, per-user progress aggregation, ownership checks.
5. **Notes** – Versioned video notes, optimistic stale-write protection, Tiptap editor with debounced autosave.
6. **Frontend** – Dashboard, library, import dialog, two-panel learning page with IFrame player, filters, search, recent/completed/settings pages, dark mode.
7. **Dashboard / UX** – Continue-learning cards, stats, recent activity, skeleton/empty/error states, toast feedback.
8. **Independent notes** – Standalone notes, dedicated notes dashboard, filters/search/sort, source detach, legacy migration, ownership isolation.
9. **Testing** – JUnit 5 + MockMvc/H2 integration tests, Testcontainers test (auto-skip without Docker), Vitest + RTL frontend tests.
10. **Deployment / docs** – Dockerfiles, Compose, `.env.example`, README, `DEPLOYMENT.md`, Flyway verification, final regression pass.

## Phase Status

| Phase | Status | Notes |
| --- | --- | --- |
| 1 – Foundation | Complete | Monorepo, Java 21/Spring Boot 3.3 backend, React 18/TypeScript/Vite frontend, PostgreSQL default with a no-install H2 local profile, Flyway, shared `ApiResponse<T>` contract. |
| 2 – Authentication | Complete | Register/login, BCrypt, JJWT HS384 tokens, stateless Spring Security, `/api/auth/me`, protected frontend routes. |
| 3 – Playlist Import | Complete | URL parser, YouTube Data API client with pagination/batched durations, shared metadata, per-playlist import lock, duplicate handling, manual resync. |
| 4 – Progress Tracking | Complete | Idempotent completion endpoints, per-user aggregation, dashboard stats, resume point, ownership checks on all operations. |
| 5 – Notes Management | Complete | Private versioned video notes, 409 stale-write rejection, Tiptap editor, debounced autosave with request sequencing. |
| 6 – Main Frontend | Complete | Dashboard, library, import dialog, two-panel learning page, YouTube IFrame player, search/filters/sorting, recent/completed/settings, dark mode, lazy-loaded routes. |
| 7 – Dashboard / UX | Complete | Continue-learning cards, stats, recent activity, skeleton/empty/error states, toast feedback, responsive layouts. |
| 8 – Independent Notes | Complete | `/notes` dashboard and `/notes/:noteId` editor, All/Standalone/Playlist/Video/Recently Updated filters, search, sort, pagination, standalone + playlist notes, video notes with parent playlist context, structured JSON editor, autosave states, detach, delete, ownership validation, V3/V4 migration/backfill. |
| 9 – Testing | Complete | 54 backend tests (4 Docker-dependent skips), 103 frontend tests across 14 files, TypeScript check and production build pass; 111/111 real-browser Chrome 159 QA checks passed in WB-7. |
| 10 – Docker / Docs | Complete with caveats | Multi-stage Dockerfiles, Nginx SPA config, Compose, `.env.example`, README, `DEPLOYMENT.md`, local H2 option. V1–V8 applied and verified on Layerbase (`v8`); Compose stack not started locally (no Docker daemon). |
| 11 – Note Collections | Complete | Hierarchical user-owned folders, unlimited nesting with cycle protection, note assign/move/unassign, safe deletion that keeps notes, and Collections-only `/notes` explorer with breadcrumbs and search. |
| 12 – Automatic Playlist Collections | Complete | One stable root collection per `(user_id, playlist_id)`, automatic assignment for playlist notes, resync name sync unless user customized, preservation on playlist removal, V7 backfill for existing playlists/notes, and per-user isolation. |
| 13 – Whiteboards WB-0/WB-1 | Complete (`8b947cb`, pushed) | Independent user-owned boards with V8 JSONB schema, optimistic locking, `/api/whiteboards` CRUD + duplicate, `/whiteboards` dashboard, and minimal Excalidraw editor shell. |
| 14 – Whiteboards WB-2 | Complete (`743e6e6`, pushed) | YouDemy editor chrome (top toolbar, tool palette, contextual properties, blank-canvas guidance), infinite pan/zoom/fit/grid, freehand/eraser/shapes/text/sticky notes, selection and styling, native Excalidraw undo/redo history. |
| 15 – Whiteboards WB-3 | Complete (`7a0925d`, `c55e831`) | Document/viewport serialization, meaningful-change fingerprinting, 1.5s debounced autosave with in-flight queuing, `expectedVersion` 409 conflict recovery, toolbar save status + Retry/Reload, `beforeunload` + back-navigation guard, and per-user/board `localStorage` recovery. |
| 16 – Whiteboards WB-4 | Complete (`598698c`, pushed) | Excalidraw-bound connectors (start/end bindings, shapes, direction, arrowheads, stroke styling, move-following, safe deletion), hierarchical mind maps with `customData` metadata, root/child/sibling/parent actions, `Tab`/`Enter` shortcuts with editing guards, deterministic auto-layout, and persistence/undo-redo through WB-3 autosave and native Excalidraw history. |
| 17 – Whiteboards WB-5 | Complete (`0133642`, review fixes `42dcc07`, pushed) | Top-first layer panel with multi-select, rename, drag/drop and stack order, lock, reversible hide/show, safe deletion, native grouping, and collapsible mind-map hierarchy; contextual six-way alignment, distribution, equal spacing, and group/order/lock/hide controls. Rotation-aware bounds; bound text/connectors and soft-hidden data preserved through Excalidraw history and WB-3 autosave. Independent-review fixes preserve hidden layers on reorder, protect locked elements and bound arrows during alignment/distribution, repair bound-label links on show after reload, and rely on Excalidraw's `syncInvalidIndices`. |
| 18 – Whiteboards WB-6 | Complete (`da5cfad`, pushed) | Compact export dialog with PNG (resolution, background/transparency), SVG (vector), and PDF (A4/Letter/A3, orientation, fit-to-page or overlapping tiles via `jspdf`); frozen scene snapshot, hidden-layer exclusion, locked-element inclusion, selection expansion for bound text/connectors, sanitized filenames, cancellation/error states, and object-URL cleanup. Export is non-mutating; no backend/API/schema changes. Manual browser checklist in `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` executed in WB-7. |
| 19 – Whiteboards WB-7 | Complete locally (uncommitted; verdict `READY WITH LIMITATIONS`) | Full WB-0–WB-6 audit (0 product defects), 4 added regression tests, stale docs corrected, and 111/111 real-browser Chrome 159 checks passed (CRUD, canvas, autosave/conflict, connectors/mind maps, layers/alignment, PNG/SVG/PDF export, cancellation/URL cleanup, security probes, 100–2,000-element performance, error UX). Final report `docs/WHITEBOARD_FINAL_QA_REPORT.md`, release checklist, and known limitations documented. Docker/Testcontainers, Compose stack, cross-browser parity, axe/WCAG, and deployment remain unverified. |

## Implemented Features

### Backend
- Auth endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.
- Playlist endpoints: import, list, summary, remove from library, set last-watched, resync, paged videos, progress summary. Removing a playlist detaches notes instead of deleting them.
- Video endpoints: idempotent complete/uncomplete and legacy-compatible private versioned note read/write.
- Independent notes endpoints: `POST /api/notes`, `GET /api/notes`, `GET /api/notes/search`, `GET /api/notes/{id}`, `PUT /api/notes/{id}`, `DELETE /api/notes/{id}`, `PATCH /api/notes/{id}/source`.
- Playlist notes endpoints: `GET /api/playlists/{playlistId}/notes`, `POST /api/playlists/{playlistId}/notes`.
- Note collection endpoints: `GET/POST /api/note-collections`, `PUT /api/note-collections/{id}`, `PATCH /api/note-collections/{id}/parent`, `DELETE /api/note-collections/{id}`, `GET /api/note-collections/{id}/notes`, `GET /api/note-collections/unorganized/notes`, and `PATCH /api/notes/{id}/collection`.
- Notes support standalone, playlist, and video sources; video notes keep parent playlist association. `video_id` / `source_playlist_id` use `ON DELETE SET NULL`, source snapshots are preserved, and ownership checks are enforced on all note/playlist operations.
- Per-user dashboard statistics/activity, recently watched, completed videos.
- YouTube URL parsing and Data API v3 client with playlist metadata, paginated items, private/deleted video filtering, and batched duration lookup.
- Shared playlist/video metadata with per-user library, progress, notes, and access records; UUID keys and Flyway-managed constraints/indexes.
- Per-playlist `ReentrantLock` around a `TransactionTemplate` to prevent concurrent duplicate imports.
- Consistent success/error response envelopes, Bean Validation, structured field errors, actuator health endpoint.
- Local file-backed H2 profile for development without PostgreSQL or Docker; data persists in `backend/data/youdemy.mv.db`. PostgreSQL remains the production/default database.
- Automatic import of repository-root `.env` for local backend runs, with environment variables taking precedence.
- Flyway migrations `V1` (schema), `V2` (`user_video_progress.created_at`), `V3` (independent notes + backfill), `V4` (idempotent playlist-note association/index backfill), `V5` (playlist-scoped ordering), `V6` (hierarchical note collections), `V7` (automatic playlist collections + backfill), `V8` (independent whiteboards).
- Whiteboard endpoints: `GET/POST /api/whiteboards`, `GET/PUT/PATCH/DELETE /api/whiteboards/{id}`, `POST /api/whiteboards/{id}/duplicate`; per-user ownership (404 cross-user), ≤5 MB shape-checked JSONB documents, 409 on stale `expectedVersion`.
- Imported playlists automatically get one root collection named after the playlist; re-imports reuse it. Playlist/resync title changes sync the name unless the user renamed the collection. Playlist notes default into that collection, standalone notes stay unorganized unless assigned, and removing a playlist keeps its collections, nested folders, and notes.

### Frontend
- Login/register pages, JWT persistence, auth guard, automatic unauthorized handling.
- Responsive dashboard and library with search, status filters, sorting, skeletons, empty states, error states.
- Playlist import dialog and manual sync action.
- Two-panel learning page with searchable video list, embedded YouTube IFrame player, completion controls, resume deep links, navigation.
- Rich-text notes with structured TipTap JSON, debounced autosave, request sequencing, retry, version-conflict handling, and legacy HTML rendering.
- Dedicated notes dashboard with filters, debounced search, sorting, pagination, cards, create/delete, and empty/error states.
- Playlist learning page includes a playlist Notes section (playlist + video notes) with create/edit/delete.
- Dedicated note editor page with title autosave, source label, playlist/video context, detach, delete, and conflict-safe saving.
- Recently watched, completed videos, settings pages; light/dark theme; toast feedback.
- TanStack Query data layer, Axios client, React Router, Lucide icons, shadcn-style UI primitives.
- Route-level lazy loading and manual vendor chunks to keep the initial bundle small.
- Whiteboards dashboard (`/whiteboards`: create/open/rename/duplicate/delete, search, sort, grid/list) and `/whiteboards/:whiteboardId` editor with YouDemy toolbar, tool palette, contextual properties panel, blank-canvas guidance, and an Excalidraw canvas adapter (`canvasAdapter.ts`); debounced autosave with 409 conflict recovery and local draft restoration (WB-3), bound connectors and hierarchical mind maps (WB-4), WB-5 layer, grouping, alignment, distribution, locking, and reversible visibility controls, and WB-6 PNG/SVG/PDF export via Excalidraw native exporters and `jspdf`.

### Infrastructure and documentation
- Multi-stage `backend/Dockerfile` and `frontend/Dockerfile`, plus `.dockerignore` files.
- `frontend/nginx.conf` with SPA history fallback, static asset caching, and `/api` reverse proxy to the backend service.
- Vite dev server `/api` proxy to `http://localhost:8080`, so no frontend `.env` is needed locally.
- `docker-compose.yml` for PostgreSQL, optional Redis (`cache` profile), backend, frontend.
- Maven wrapper so no global Maven install is required.
- `.env.example` with placeholders only; no real secrets committed.
- `README.md`, `PROGRESS.md`, and `DEPLOYMENT.md` with setup, API reference, architecture notes, deployment settings, testing, troubleshooting.
- Verified Flyway V1–V6 on Layerbase; existing video notes preserved as `VIDEO` notes with snapshots.

## Remaining Work / Known Limitations

- `docker compose --env-file .env.example config --quiet` validates. The Compose stack has not been built or started here; the Docker daemon was unavailable.
- `PostgresMigrationTest` and `V7BackfillMigrationTest` are skipped locally without Docker. On Layerbase, Flyway V1–V8 are applied (`v8`) and verified directly; V8's PostgreSQL schema assertions have not executed via Testcontainers locally.
- Live YouTube playlist import has not been verified because no real `YOUTUBE_API_KEY` was provided. Production uses `YouTubeRestClient`; tests mock the API.
- Render dashboard settings (backend Root Directory `backend`, Dockerfile Path `Dockerfile`, frontend Root Directory `frontend`) and redeployment must be applied by the repository owner; `DEPLOYMENT.md` documents the exact values.
- WB-6 real-browser verification of exported PNG/SVG/PDF appearance, downloads, and object-URL cleanup is pending (`docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md`); automated tests mock Excalidraw exporters and `jsPDF`.
- Redis is an optional Compose profile only; the application does not require it.

## Known Bugs

- None known in implemented application code.
- Fixed: `PlaylistSummaryProjection` constructor/type mismatch by using `long` for the HQL `count()` projection.
- Fixed: backend integration test envelope unwrapping and shared state via `data` helpers and per-test `@Transactional` isolation.
- Fixed: missing `user_video_progress.created_at` via additive `V2__add_created_at_to_user_video_progress.sql`.
- Fixed: UTF-8 BOM and missing `java.util.List` import in new Notes Java files.
- Fixed: note list pagination now returns the shared `PagedResponse<T>` shape expected by the frontend.
- Fixed: conflict detection accepts plain error objects as well as Axios errors.

## Test Results

### Backend

Executed with `./mvnw.cmd test` from `backend/`.

- **54 tests run, 0 failures, 0 errors, 4 skipped**
- `AuthIntegrationTest`: 5 passed
- `DatabaseUrlEnvironmentPostProcessorTest`: 7 passed
- `EnvFileImportTest`: 1 passed
- `NoteCollectionIntegrationTest`: 6 passed
- `NotesIntegrationTest`: 9 passed
- `PlaylistCollectionIntegrationTest`: 6 passed
- `PlaylistIntegrationTest`: 7 passed
- `WhiteboardIntegrationTest`: 6 passed (WB-7 added `searchEscapesLikeWildcardsAndLongTitlesAreTruncated`)
- `YouTubeUrlParserTest`: 3 passed
- `PostgresMigrationTest` (3 tests) and `V7BackfillMigrationTest` (1 test): skipped locally (require Docker)

### Frontend

Commands (from `frontend/`): `npm run -s typecheck`, `npm run -s test -- --run`, `npm run -s build` (executed with `npm.cmd` in PowerShell)

- **103 tests passed** across 14 test files
- `auth.test.tsx`: 5 passed
- `learning.test.tsx`: 6 passed
- `notes.test.tsx`: 3 passed (JSON autosave, retry, conflict indicator)
- `notesDashboard.test.tsx`: 8 passed (collections-only notes page, debounced search, create, title autosave/detach, delete)
- `noteCollections.test.tsx`: 3 passed
- `playlistNotes.test.tsx`: 3 passed
- `playlists.test.tsx`: 4 passed
- `whiteboards.test.tsx`: 21 passed (dashboard CRUD, canvas adapter, WB-2 editor/styles/shortcuts, WB-3 autosave/conflict/recovery, WB-5 editor controls, and WB-6 non-mutating export trigger)
- `whiteboardLayers.test.ts`: 11 passed (layer ordering/rename/lock/delete, reversible visibility persistence, native grouping, alignment including rotated bounds, distribution, hidden-layer preservation on reorder, connected-shape alignment/distribution, bound-label restoration after reload, locked-element protection, and logical-unit capabilities)
- `mindMapService.test.ts`: 10 passed (bindings, geometry, styling, move-following, deletion, hierarchy, layout, serialization)
- `whiteboardMindMap.test.tsx`: 5 passed (toolbar hierarchy actions, shortcut guards, connector styling/deletion, autosave + reload, native history)
- `whiteboardExport.test.ts`: 15 passed (visibility/locked filtering, rotation-aware bounds, selection expansion with bound text/connectors, option validation, filename sanitization, PNG/SVG/PDF generation options, tiling/scale caps, cancellation)
- `whiteboardExportDialog.test.tsx`: 6 passed (format options, selection availability, empty-scene validation, PNG transparency/scale, in-flight cancellation, errors, PDF options)
- `whiteboardExportDownload.test.ts`: 3 passed (WB-7: blob URL revocation/anchor cleanup, filename sanitization, `AbortError` on cancellation)
- TypeScript check and production build succeed (chunk-size warnings only). `vitest.config.ts` sets `testTimeout: 10000` for parallel-suite stability.

### Real-browser QA (WB-7, 2026-12-29)

Google Chrome 159 on Windows via Python Playwright (`executable_path` to installed Chrome; bundled Playwright Chromium absent): **111/111 checks passed**, 0 application page errors — Stage 1 32/32, Stage 2 39/39, Stage 3 28/28, Stage 4 12/12. Covered Dashboard/CRUD, real canvas editing, debounced autosave + reload + 409 conflict/recovery, connectors/mind maps, layers/alignment, real PNG/SVG/PDF downloads and tiling, cancellation/object-URL cleanup (`created=5 revoked=5 pending=[] anchors=0`), 401/404/400/409 security probes, and 100/500/1,000/2,000-element performance (2,000-element capped PDF 6.42 s). Benign third-party `Permissions policy violation: unload is not allowed in this document.` console errors originate in `@excalidraw/excalidraw`; Stage 2 logged 30 expected console errors from intentional probes/aborted PUT. See `docs/WHITEBOARD_FINAL_QA_REPORT.md`.

The build emitted Vite chunk-size warnings for 4 large existing editor/vendor chunks. Remaining unverified: Docker/Testcontainers PostgreSQL migration tests and Compose stack (no Docker daemon), Firefox/Safari/Edge parity, axe/WCAG audit, live YouTube import, and Render deployment. WB-6/WB-7 PDF uses rasterized artwork (text not selectable) and caps render scale on large boards; `npm audit --omit=dev` reports 15 transitive advisories. See `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` and `docs/WHITEBOARD_KNOWN_LIMITATIONS.md`.

## Verification Checklist

- [x] Backend test suite passes.
- [x] Frontend test suite, typecheck, and production build pass.
- [x] Flyway V1–V3 applied to Layerbase; startup reported schema version `v3`.
- [x] Existing video notes verified as 7 `VIDEO` notes with source snapshots.
- [x] V6/V7 executed in a rolled-back dry run against Layerbase PostgreSQL: 6 auto playlist collections and 6 associated playlist notes, preserving the `JAVA` collection and standalone note.
- [x] Notes ownership, detach, playlist-removal preservation, and 409 conflict coverage added.
- [x] README, `.env.example`, and `DEPLOYMENT.md` updated for notes/deployment.
- [x] V7 code, migration, tests, and agent docs committed and pushed as `fc154c7` (2026-12-22).
- [x] Whiteboard WB-0/WB-1 + V8 committed and pushed as `8b947cb` (2026-12-24).
- [x] Whiteboard WB-2 committed and pushed as `743e6e6` (2026-12-25); WB-3 committed as `7a0925d` and `c55e831` (2026-12-26).
- [x] Whiteboard WB-4 committed and pushed as `598698c`, WB-5 committed and pushed as `0133642`, and WB-5 independent-review fixes committed and pushed as `42dcc07` (2026-12-26/27).
- [x] Whiteboard WB-6 export committed and pushed as `da5cfad` and locally verified (2026-12-28); manual browser checklist documented in `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` and executed in WB-7 (2026-12-29).
- [x] Whiteboard WB-7 stabilization/final QA completed locally (2026-12-29): verdict `READY WITH LIMITATIONS`; 111/111 real-browser checks, 4 added regression tests, 19-item report, release checklist, and known limitations documented; changes uncommitted pending owner approval.
- [x] Flyway V1–V8 applied and verified on Layerbase PostgreSQL (`v8`); backend `ddl-auto: validate` and `/actuator/health` `UP` verified (2026-12-24).
- [ ] Docker/Testcontainers PostgreSQL migration tests and Docker Compose build/startup verified (blocked: no Docker daemon).
- [ ] Live YouTube import verified with a real API key.
- [ ] Render dashboard settings applied and service redeployed by owner.
