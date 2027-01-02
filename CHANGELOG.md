# CHANGELOG

Chronological record of significant changes. Dates come from Git commit history (`git log --date=short`) or dated records in `DEPLOYMENT.md` / `PROGRESS.md`; no other dates are asserted.

## Unreleased (2027-01-01)

### Added — Secure long-lived auth sessions with rotating refresh tokens (uncommitted/unstaged, locally verified)
- Added Flyway `V9__refresh_tokens.sql`, `RefreshTokenEntity`, `RefreshTokenRepository`, `RefreshTokenService`, `JwtProperties`, `CorsProperties`, and `AuthCookieOriginFilter`; updated `AuthService`, `AuthController`, `SecurityConfig`, `application.yml`, `application-docker.yml`, `application-test.yml`, `README.md`, and `.env.example`.
- Access tokens remain HS384 JWTs (existing claims/filter) with a 15-minute default (`JWT_ACCESS_MINUTES`); register/login also set a `HttpOnly`, `SameSite=Lax`, `Path=/api/auth` cookie (`Secure` by default in Docker) carrying a 64-byte CSPRNG opaque refresh token (30-day default, `JWT_REFRESH_DAYS`). Only its SHA-256 hex hash is persisted in `refresh_tokens`; raw tokens never appear in JSON, storage, or logs.
- Added `POST /api/auth/refresh` (pessimistic row-locked transactional rotation, reuse detection revoking the whole `family_id`, clear cookie and 401 on invalid/expired/reused tokens or unknown user), `POST /api/auth/logout` (revoke presented token + clear cookie), and `POST /api/auth/logout-all` (revoke all tokens for the user + clear cookie; reusable for security events). Explicit credentialed CORS and `Origin`/`Referer` + `X-Requested-With: XMLHttpRequest` checks protect cookie-authenticated auth POSTs.
- Frontend `lib/api.ts` and `AuthContext.tsx` now keep the access JWT in memory only, remove legacy `localStorage['youdemy.token']`, single-flight Axios 401 refresh and retry once with the rotated token (never refreshing auth endpoints), dedupe concurrent session restores (StrictMode/dev double-mount) so one refresh cookie is never replayed as reuse, restore sessions via the refresh cookie before showing unauthenticated UI, and clear in-memory state/query cache on unauthorized/logout.
- Added/updated tests: `AuthIntegrationTest` (13), `RefreshTokenServiceTest` (2), `apiRefresh.test.ts` (4), `auth.test.tsx` (8, including concurrent restore dedupe). Verified: backend `./mvnw.cmd test` **65 run, 0 failures, 0 errors, 4 Docker-only skips**; frontend `npm run -s typecheck` clean, `npm run -s test -- --run` **118 passed across 16 files**, `npm run -s build` succeeded. Live backend + Vite proxy smoke and Google Chrome 159 real-browser QA **18/18 checks passed** (register/login cookie, reload restore, 401 refresh/retry, logout, no web-storage tokens, 0 page errors). V9 is not applied to Layerbase; PostgreSQL/Docker verification not executed.

### Verified — Notes editor independent QA fixes (uncommitted/unstaged, locally verified)
- Independent QA of committed/pushed `1f94312` found and fixed 4 verified defects (no backend, API, schema, migration, or dependency changes): cursor/selection loss on autosave (`NoteEditorPage.tsx`, `RichTextEditor.tsx`), selection bubble overlapping/intercepting the main toolbar (`EditorBubbleMenu.tsx`, `RichTextEditor.tsx`), lost selection after move/duplicate/delete block actions disabling Move block down (`BlockActionsBar.tsx`), and stale local editor content remaining after a 409 Reload (`NoteEditorPage.tsx`).
- Added 3 regression tests: `NotesIntegrationTest.duplicateVideoNoteCreationReturnsConflict`, `notesEditorUpgrade.test.tsx` (block move selection), `notesDashboard.test.tsx` (409 reload restores saved content).
- Verified: backend `./mvnw.cmd test` **55 run, 0 failures, 0 errors, 4 Docker-only skips**; frontend `typecheck` clean, `npm run -s test -- --run` **111 passed across 15 files**, `build` succeeded; `git diff --check` clean (LF/CRLF warnings only). Real-browser Chrome 159 QA **109/109 checks passed** across 4 stages (core formatting/slash/lists/autosave, advanced blocks/responsive/themes, multi-block persistence plus legacy HTML/JSON compatibility, 409 conflict UI), 0 page errors. Verdict for `1f94312` alone: `NEEDS FIXES` (fixes prepared for owner review/commit).

### Added — Notion-inspired Notes editor upgrade (committed and pushed in `1f94312`, locally verified)
- Upgraded `frontend/src/components/notes/RichTextEditor.tsx`, `frontend/src/pages/NoteEditorPage.tsx`, `frontend/src/index.css`, and `frontend/src/lib/noteContent.ts` while preserving the existing TipTap JSON / legacy HTML persistence contract and zero backend or database changes.
- Added selection-floating `EditorBubbleMenu.tsx` (bold, italic, underline, strikethrough, inline code, highlight, text color, link dialog, text alignment), `/` `SlashCommandMenu.tsx` (14 block types with filtering and keyboard navigation, suppressed inside code blocks), `TableControlsBar.tsx`, and `BlockActionsBar.tsx` (move up/down, duplicate, delete, turn-into).
- Added custom Tiptap `2.10.3`-compatible nodes and extensions: `CalloutExtension` / `CalloutNodeView` (`info`, `warning`, `success`, `important`), `ToggleExtension` / `ToggleNodeView` (collapsible with editable title and nested content), `CustomCodeBlockExtension` / `CodeBlockNodeView` (`lowlight` + `highlight.js` for 10 languages + copy button), `CustomImageExtension` / `ImageNodeView` (width/alignment controls + graceful broken-image fallback), `TaskList` / `TaskItem` (nested), and `Table` / `TableRow` / `TableHeader` / `TableCell`.
- Added `frontend/src/__tests__/notesEditorUpgrade.test.tsx` (6 tests). Verified locally: `npm run -s typecheck` clean, `npm run -s test -- --run` **109 passed across 15 files**, `npm run -s build` succeeded.

## 2026-12-29

### Verified — Whiteboard WB-7 stabilization and final QA (committed in `87f7cb0`, pushed; verdict `READY WITH LIMITATIONS`)
- Audited WB-0–WB-6 against `docs/WHITEBOARD_SPEC.md` (source, tests, dependencies, Git history): **0 verified product defects**; no product-code, API, schema, migration, or dependency changes. WB-5 review fixes in `42dcc07` remain intact.
- Added 4 regression tests: `backend/src/test/java/com/youdemy/whiteboard/WhiteboardIntegrationTest.java` (`searchEscapesLikeWildcardsAndLongTitlesAreTruncated`: LIKE `%`/`_` escaping and >255-char title → `400 VALIDATION_ERROR` with `fieldErrors.title`) and `frontend/src/__tests__/whiteboardExportDownload.test.ts` (3 tests: blob URL revocation/anchor cleanup, filename sanitization, `throwIfAborted`).
- Executed real-browser QA in Google Chrome 159 (Windows, Python Playwright with installed Chrome executable): **111/111 checks passed** across 4 stages (Dashboard/CRUD, real canvas editing, debounced autosave + reload + 409 conflict/recovery, connectors/mind maps, layers/alignment, real PNG/SVG/PDF downloads and tiling, cancellation/object-URL cleanup, 401/404/400/409 probes, 100/500/1,000/2,000-element performance, error handling); 0 application page errors. Benign `Permissions policy violation: unload is not allowed in this document.` console errors originate in `@excalidraw/excalidraw`.
- Sequential final verification: `./mvnw.cmd test` **54 run, 0 failures, 0 errors, 4 Docker-only skips**; `npm run -s typecheck` clean; `npm run -s test -- --run` **103 passed across 14 files**; `npm run -s build` succeeded; `git diff --check` clean.
- Created `docs/WHITEBOARD_FINAL_QA_REPORT.md` (19-item report), `docs/WHITEBOARD_V1_RELEASE_CHECKLIST.md` (sign-off gates and full manual QA procedure), `docs/WHITEBOARD_KNOWN_LIMITATIONS.md`; updated `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md` (status executed; corrected filename `Java- Mind Map - v2.png` and vector `<path>` arrowhead note), `README.md`, `DEPLOYMENT.md` (test counts and WB-7 status), `CURRENT_STATUS.md`, `NEXT_TASK.md`, `PROGRESS.md`.
- Unverified / limitations: Docker/Testcontainers migration tests and Compose stack not executed (no Docker daemon), Firefox/Safari/Edge parity and axe/WCAG audit not run, no deployment performed, PDF export is rasterized (not selectable vector text), 15 transitive `npm audit --omit=dev` advisories remain.

### Docs — Status alignment (committed in `8b7a746`, pushed)
- Corrected whiteboard phase status references to mark WB-6 export as committed and pushed.

## 2026-12-28

### Added — Whiteboard WB-6 PNG/SVG/PDF export (committed in `da5cfad`, pushed, frontend-only)
- Added `frontend/src/components/whiteboards/export/` (`exportTypes.ts`, `exportDownload.ts`, `whiteboardExportService.ts`, `pngExport.ts`, `svgExport.ts`, `pdfExport.ts`) and `WhiteboardExportDialog.tsx`; wired a compact Export button in `WhiteboardToolbar.tsx` and a frozen `exportSnapshot` in `WhiteboardEditorPage.tsx`. Exported `ElementBounds` / `getCanvasElementBounds` from `canvasAdapter.ts`.
- PNG uses Excalidraw's native `exportToBlob` (1×–3× resolution, background and transparent-background options); SVG uses native `exportToSvg` (vector shapes, text, arrowheads); PDF uses native `exportToCanvas` plus the single new dependency `jspdf@^4.2.1` (A4/US Letter/A3, portrait/landscape, fit-to-page or overlapping tiles, capped render scale for large boards). PDF contains high-resolution rasterized artwork, not selectable vector text.
- Hidden/soft-deleted layers are excluded; locked visible elements are included; selection scope expands to bound text and connectors whose endpoints are both included; filenames are sanitized from the board title. Loading, in-flight cancellation (`AbortSignal`), validation/error alerts, toasts, and object-URL revocation are implemented. Export never mutates the saved document, selection, history, IDs, order, groups, bindings, or autosave; no backend, API, migration, or JSONB schema changes.
- Added `whiteboardExport.test.ts` (15 tests), `whiteboardExportDialog.test.tsx` (6 tests), and non-mutating toolbar trigger coverage in `whiteboards.test.tsx` (21 tests); set `testTimeout: 10000` in `vitest.config.ts` for suite stability. Verified locally: backend **53 run, 0 failures, 0 errors, 4 Docker-only skips**; frontend **100 tests passed across 13 files**, `typecheck`, and `build` succeed; `git diff --check` clean (LF/CRLF warnings only). Real-browser visual verification remains pending; see `docs/WHITEBOARD_EXPORT_MANUAL_CHECK.md`.

## 2026-12-27

### Fixed — Whiteboard WB-5 independent review follow-ups (committed in `42dcc07`, pushed)
- Preserved soft-hidden layers when `reorderCanvasLayer` swaps forward/backward across hidden elements (previously spliced out and permanently lost).
- Excluded bound arrows and locked elements from alignment/distribution units so connected shapes align/distribute correctly and locked objects never move; arrangement capabilities now count logical units.
- Re-established container `boundElements` when showing hidden bound labels after a save/reload cycle, since Excalidraw's `restore({ repairBindings: true })` strips links to deleted labels.
- Replaced full-scene fractional reindexing on every layer commit with Excalidraw's `syncInvalidIndices`, and removed the unused `fractional-indexing` direct dependency; hidden count now counts visible layer rows.
- Added 5 regression tests in `frontend/src/__tests__/whiteboardLayers.test.ts` (11 tests total). Verified locally: backend **53 run, 0 failures, 0 errors, 4 Docker-only skips**; frontend **78 tests passed across 11 files**, `typecheck`, and `build` succeed. Real-browser drag/drop and large-board behavior remain unverified (mocked Excalidraw).

## 2026-12-26

### Added — Whiteboard WB-4 structured diagramming and mind maps (committed in `598698c`, pushed)
- Extended `canvasAdapter.ts` as the sole Excalidraw boundary with genuine bound connectors: `startBinding`/`endBinding` plus shape `boundElements`, straight/curved/elbowed geometry, direction/arrowheads, stroke color/width derived from AppState defaults, move-following geometry refresh (`refreshBoundArrowGeometry`), and safe deletion that cleans up dangling bindings.
- Added `frontend/src/components/whiteboards/mindMapService.ts` for hierarchical mind maps built from Excalidraw-native shapes with bound text and bound arrows, `customData` hierarchy metadata (`role`, `rootId`, `parentId`, `level`, `childId`), root/child/sibling/parent creation, multi-level nesting, reparenting and safe deletion, node styling, and deterministic auto-layout.
- Added `WhiteboardMindMapBar.tsx` actions (Start Mind Map, Add Child, Add Sibling, Add Parent, Auto-layout, Connect Selected Shapes), connector appearance controls in `WhiteboardPropertiesPanel.tsx`, `onCanvasKeyDown` in `WhiteboardCanvas.tsx`, and `Tab` (child) / `Enter` (sibling) shortcuts in `WhiteboardEditorPage.tsx` suppressed while editing text or interacting with inputs/textareas/contenteditable.
- Reused WB-3 `useWhiteboardAutosave.ts` for persistence and Excalidraw native history (`CaptureUpdateAction.IMMEDIATELY`) for undo/redo; bindings and `customData` survive serialization/restoration and save/reload. No backend, API, or migration changes.
- Added `frontend/src/__tests__/mindMapService.test.ts` (10 tests) and `frontend/src/__tests__/whiteboardMindMap.test.tsx` (5 tests).
- Verified locally: backend **53 tests run, 0 failures, 0 errors, 4 skipped**; frontend **66 tests passed across 10 files**, typecheck and production build succeed. Docker-only Testcontainers tests and real-browser interactive connector-move behavior remain unverified locally.

### Added — Whiteboard WB-5 layers and alignment (committed in `0133642`, pushed)
- Added `WhiteboardLayersPanel.tsx` for top-first layers, multi-selection, rename, drag/drop reorder, front/back/forward/backward actions, locking, reversible visibility, Show All Hidden, safe deletion, and collapsible mind-map hierarchy. Added the arrangement toolbar with all six alignments, horizontal/vertical distribution, equal spacing, grouping/ungrouping, stacking, lock, and hide actions.
- Extended `canvasAdapter.ts` with native group IDs and locking, z-order operations using Excalidraw's fractional indices, bound-text/connector-aware layer operations, rotation-aware bounding-box alignment, and soft-hidden serialization/fingerprinting. Uses Excalidraw's `getSceneElementsIncludingDeleted()` so visibility remains reversible after any later scene update; no backend/API/migration changes and no second history system.
- Integrated the panels into `WhiteboardEditorPage.tsx` and the layer toggle into `WhiteboardToolbar.tsx`. Updated `mindMapService.ts` so WB-4 scene changes preserve soft-hidden objects.
- Added `whiteboardLayers.test.ts` (6 tests initially, 11 after review fixes) plus editor integration coverage for panel activation and alignment. Verification at commit: **73 tests passed across 11 files**, typecheck and production build succeeded; backend **53 run, 0 failures, 0 errors, 4 Docker-only skips**. Real-browser drag/drop and large-board interactions remain unverified.

## 2026-12-26

### Added — Whiteboard WB-3 autosave and persistence (committed in `7a0925d`, `c55e831`)
- Extended `canvasAdapter.ts` (`serializeExcalidrawScene` / `deserializeExcalidrawScene` preserving viewport `scrollX`/`scrollY`/`zoom`, `files`, background/grid settings; `getDocumentContentFingerprint` ignoring tool/menu/selection UI noise) and keyed `WhiteboardCanvas.tsx` by `boardKey` for clean board switching and server reload restoration.
- Added `frontend/src/hooks/useWhiteboardAutosave.ts` with 1.5s debounced autosave, serialized in-flight save queuing, `expectedVersion` optimistic locking, HTTP `409` conflict recovery (preserving local edits, fetching latest server board, reload or explicit overwrite), `beforeunload` + back-navigation protection, and per-user/per-board `localStorage` draft recovery.
- Updated `WhiteboardToolbar.tsx` (status indicator + Retry/Reload), `WhiteboardEditorPage.tsx` (conflict/recovery banners), `AuthContext.tsx` (`useOptionalAuth`), `useApi.ts`, and backend `UpdateWhiteboardRequest.java` / `WhiteboardService.java` (optional `thumbnailUrl` on `PUT /api/whiteboards/{id}`).
- Verified locally at WB-3 completion: backend **53 tests run, 0 failures, 0 errors, 4 skipped**; frontend **49 tests passed across 8 files** (17 whiteboard tests), typecheck and production build succeed.

## 2026-12-25

### Added — Whiteboard WB-2 core canvas editing (pushed to `origin/main`)
- Replaced the minimal editor shell with YouDemy-styled editor chrome around Excalidraw 0.18.1 in zen mode: `WhiteboardToolbar.tsx` (back link, title rename, undo/redo, zoom in/out/reset/fit, grid), `WhiteboardToolPalette.tsx` (select, pan, freedraw, eraser, rectangle, diamond, ellipse, line, arrow, text, sticky note, delete selection), `WhiteboardPropertiesPanel.tsx` (contextual stroke/fill/width/fill-style/opacity/text-size controls), and blank-canvas guidance.
- Extended `canvasAdapter.ts` as the sole canvas-engine boundary with tool/style presets, sticky-note solid-fill rectangle preset (Excalidraw bound-text editing), selection styling/deletion (including bound text) via `updateScene` + `CaptureUpdateAction`, native Excalidraw shortcut dispatch for undo/redo/zoom (single history stack), grid toggle, and `scrollToContent` fit-to-content.
- Kept backend, migrations, API contract, and document serialization format unchanged; canvas autosave/persistence remains deferred to WB-3. Title rename uses the existing `PATCH /api/whiteboards/{id}`.
- Verified locally: backend **53 tests run, 0 failures, 0 errors, 4 skipped**; frontend **44 tests passed across 8 files** (12 whiteboard tests), typecheck and production build succeed. Docker-only Testcontainers tests remain skipped locally.

## 2026-12-24

### Added — Whiteboard WB-0/WB-1 foundation and dashboard CRUD (`8b947cb`, pushed to `origin/main`)
- Added `docs/WHITEBOARD_SPEC.md` and independent `V8__whiteboards.sql` (`whiteboards` table owned directly by `users`, JSONB `document_data`, `thumbnail_url`, `is_favorite`, `@Version version`; no learning-module FKs).
- Added backend `whiteboard` package (`WhiteboardController`, `WhiteboardService`, `WhiteboardEntity`, `WhiteboardRepository`, DTOs) with per-user ownership (cross-user → 404), shape-checked and ≤5 MB document payloads, optimistic locking (409 on stale `expectedVersion`), and `/api/whiteboards` CRUD + duplicate endpoints.
- Added frontend whiteboard dashboard (`/whiteboards`: create/open/rename/duplicate/delete, search, sort, grid/list), minimal editor shell (`/whiteboards/:whiteboardId`) with an Excalidraw canvas adapter (`@excalidraw/excalidraw@0.18.1`, MIT), Sidebar navigation, TanStack Query hooks, types, and tests.
- Verified locally: backend **53 tests run, 0 failures, 0 errors, 4 skipped**; frontend **37 tests passed**, typecheck and build succeed.
- **2026-12-24 rollout verification:** Layerbase PostgreSQL 19.0 reports Flyway `v8` with V1–V8 applied successfully; V7 data preserved (6 auto root collections, 6 associated playlist video notes, `JAVA` collection and standalone notes intact), `whiteboards` has 9 columns with JSONB `document_data` and no learning-module FKs, backend started with `ddl-auto: validate` and `/actuator/health` `UP`. Docker-only Testcontainers tests remain skipped locally.

## 2026-12-22

### Changed — Notes page opens only in Collections view (`2de82ab`)
- Removed the "By playlist" view option, view-selection dropdown, grouped-by-playlist filters/sort, and their obsolete state/handlers from `frontend/src/pages/NotesPage.tsx`; `/notes` now always renders `CollectionExplorer` with the existing search input.
- Simplified `NoteEditorPage` back navigation to always return to the Collections view, and removed the now-unused `useNoteGroups` hook and cache key from `frontend/src/hooks/useApi.ts`.
- Backend endpoints (`GET /api/notes/groups`), notes, playlists, and schema/migrations are unchanged; existing playlist/video notes remain accessible through their collections.
- Updated frontend tests for the collections-only page (32 passed), typecheck, and build, plus agent docs.

## 2026-12-22

### Added — Automatic playlist collections (`fc154c7`, pushed to `origin/main`)
- `backend/src/main/resources/db/migration/V7__auto_playlist_collections.sql`: adds `note_collections.playlist_id` (`ON DELETE SET NULL`), `note_collections.name_customized`, partial unique index `(user_id, playlist_id) WHERE playlist_id IS NOT NULL`, backfills one root auto collection per `user_playlists` row (numeric ` (n)` suffix on root-name collision), and assigns only unorganized notes whose `source_playlist_id` or `video.playlist_id` matches that user's playlist.
- `NoteCollectionService.ensurePlaylistCollection(...)`: creates/reuses the stable auto collection, syncs its name on import/resync unless `name_customized = true`, and resolves sibling-name collisions.
- `PlaylistImportService.doImport` and `PlaylistService.resync` call `ensurePlaylistCollection`; explicit `PUT /api/note-collections/{id}` rename sets `name_customized`.
- `NoteService.createNote` and `saveVideoNote` default `collection_id` to the playlist's auto collection for `PLAYLIST`/`VIDEO` sources when none was explicitly chosen; standalone notes stay unorganized and manual moves still win.
- Tests: `PlaylistCollectionIntegrationTest` (6 cases), `V7BackfillMigrationTest` (PostgreSQL backfill, skipped without Docker), and a V7 uniqueness case in `PostgresMigrationTest`.

### Fixed
- `NoteCollectionRepository.findChildren` / `existsSiblingName` parent-null predicates now compare `c.parent is null` instead of `c.parent.id = null`, so root sibling-name uniqueness is enforced correctly.

### Documentation / agent handoff
- Added `AGENTS.md`, `CURRENT_STATUS.md`, `NEXT_TASK.md`, `CHANGELOG.md`; updated `README.md`, `DEPLOYMENT.md`, `PROGRESS.md` for V7, endpoint inventory, and verified database state.

## 2026-12-21

### Added — Hierarchical note collections (`f3649b1`)
- Migration `V6__note_collections.sql`: `note_collections` table (user-owned tree with `parent_id`, case-insensitive unique sibling names at root and child level, cycle-prevention trigger), nullable `notes.collection_id` FK `ON DELETE SET NULL`, and collection note index. Existing notes remain unorganized.
- API: `GET/POST /api/note-collections`, `PUT /api/note-collections/{id}`, `PATCH /api/note-collections/{id}/parent`, `DELETE /api/note-collections/{id}`, `GET /api/note-collections/{id}/notes`, `GET /api/note-collections/unorganized/notes`, `PATCH /api/notes/{id}/collection`.
- Safe deletion semantics: delete only the targeted collection, reparent direct children (rejecting name conflicts), unassign direct notes; notes and child collections are never deleted.
- Frontend Collections explorer (`CollectionExplorer.tsx`) with nested tree, breadcrumbs, search, create/rename/move/delete collection, and note move/unassign; `/notes` keeps the grouped-by-playlist view by default and adds `?view=collections&collection=<uuid>`.
- Integration tests for tree operations, cycles, ownership, and note preservation.

### Added — Group global notes by playlist (`a6e9537`)
- `GET /api/notes/groups` and grouped-by-playlist dashboard presentation with a separate "Standalone Notes" group.

## 2026-12-20

### Added — Playlist note ordering and reorder (`38763c4`)
- Migration `V5__note_ordering.sql`: playlist-scoped `notes.position` backfill (deterministic by `created_at, id`), playlist association safety backfill, and partial index.
- `PUT /api/playlists/{playlistId}/notes/reorder` with contiguous unique position validation; playlist note listing defaults to position order.

### Added — Playlist-level notes and shared associations (`b8ced71`)
- Migration `V4__playlist_notes.sql`: backfills parent playlist/title snapshots for video notes, converts orphaned video notes with surviving playlists into playlist notes, gives untitled notes readable titles, and adds a playlist-scoped note index.
- `GET /api/playlists/{playlistId}/notes`, `POST /api/playlists/{playlistId}/notes`; video notes retain parent playlist association and appear in both playlist and global note views.
- Removing a playlist detaches notes (preserving content, snapshots, and historical position) instead of deleting them.

### Added — Independent notes system (`3c12538`)
- Migration `V3__independent_notes.sql`: `notes.video_id` becomes nullable with `ON DELETE SET NULL`; adds `title`, `source_type`, `source_playlist_id` (`ON DELETE SET NULL`), `source_playlist_title`, `source_video_title`, `content_format`; replaces the `(user_id, video_id)` unique constraint with a partial unique index and adds listing indexes; backfills legacy video notes and source snapshots.
- `/notes` dashboard and `/notes/:noteId` editor with standalone/playlist/video sources, filters, search, sorting, pagination, TipTap structured JSON + legacy HTML rendering, debounced autosave, `@Version` conflict handling (409), detach, and delete.
- API: `POST /api/notes`, `GET /api/notes`, `GET /api/notes/search`, `GET /api/notes/{id}`, `PUT /api/notes/{id}`, `DELETE /api/notes/{id}`, `PATCH /api/notes/{id}/source`.

### Verified — Layerbase database (existing record)
- Flyway V1–V5 applied to Layerbase; all 7 pre-existing video notes backfilled as `VIDEO` notes with source snapshots (`DEPLOYMENT.md`).

## 2026-11-22

### Fixed — Missing progress timestamp (`24b2a76`)
- Migration `V2__add_created_at_to_user_video_progress.sql`: adds `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` so Hibernate validation matches `BaseEntity` on existing databases.

## 2026-11-21

### Added — Standard PostgreSQL connection strings (`734b523`)
- `DatabaseUrlEnvironmentPostProcessor` converts `postgresql://`/`postgres://` URLs (including embedded credentials and query parameters) to JDBC; tests cover conversion and credential precedence (`53cf336` docs clarification).

## 2026-11-19

### Added — Initial full-stack learning tracker (`9fa88b7`)
- Monorepo with Java 21/Spring Boot 3.3 backend, React 18/TypeScript/Vite frontend, Flyway `V1__initial_schema.sql` (`users`, `playlists`, `videos`, `user_playlists`, `user_video_progress`, `notes`), JWT auth, YouTube Data API v3 import with shared metadata and per-playlist lock, progress tracking, dashboard, learning page, Dockerfiles, Compose, Nginx config, `.env.example`, and `README.md`.
- Docs correction in `0c8e5a6` (backend test count and local profile configuration).

### Verified — Layerbase database (verification events, no application commit)

- Flyway `v6` confirmed applied on Layerbase (`note_collections` V6 columns present, 7 notes, 6 `user_playlists`).
- V6 + V7 SQL executed in a rolled-back dry run against Layerbase: 6 auto root collections and 6 associated playlist video notes, with the pre-existing `JAVA` collection and standalone note untouched. No production data was changed.
- Local regression: backend 48 tests run / 0 failures / 0 errors / 4 Docker-only skips; frontend 30 tests passed, typecheck and build succeed.

## Breaking changes

- None in the API response envelope or public endpoint contracts. Database schema changes across V2–V7 are additive/backfilled; V3 relaxes `notes.video_id` to nullable and drops the `(user_id, video_id)` unique constraint in favor of a partial unique index, while preserving note rows.
- **Operational note**: deploying the V7 backend (`fc154c7`) requires Flyway to apply V7 before Hibernate `ddl-auto: validate`; running that build against a database still at `v6` with Flyway disabled will fail validation on `note_collections.playlist_id` / `name_customized`.
