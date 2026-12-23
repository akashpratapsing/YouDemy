# AGENTS.md — YouDemy AI agent guide

Vendor-neutral instructions for any coding agent (OpenCode, Google Antigravity, Claude Code, Cursor, etc.). Read this file plus `CURRENT_STATUS.md` and `NEXT_TASK.md` before editing code. For history see `CHANGELOG.md`; for setup/deployment see `README.md` and `DEPLOYMENT.md`.

## 1. Project overview

YouDemy turns YouTube playlists into a focused learning tracker: import a playlist, watch videos in an embedded player, mark progress, take private rich-text notes, organize notes in hierarchical collections, and resume where you left off. It is a two-part monorepo with a shared JSON contract and no shared runtime code:

- `backend/` — Java 21 / Spring Boot 3.3 REST API (PostgreSQL, Flyway, JWT auth, YouTube Data API v3).
- `frontend/` — React 18 / TypeScript SPA (Vite, Tailwind CSS, Radix UI primitives, TanStack Query, Axios, Tiptap, React Router).

Single-user-per-account privacy: every user-owned record is keyed by `user_id`; shared YouTube metadata (`playlists`, `videos`) is reused across accounts.

## 2. Technology stack

**Backend (`backend/pom.xml`)**: Spring Web, Security, Data JPA/Hibernate, Validation, Actuator; PostgreSQL driver; Flyway (`flyway-core`, `flyway-database-postgresql`); JJWT 0.12.6; Lombok; Jackson; H2 (runtime/test); JUnit 5, Mockito, spring-security-test, Testcontainers (JUnit Jupiter + PostgreSQL). Build with the Maven wrapper (`mvnw` / `mvnw.cmd`), Java 21.

**Frontend (`frontend/package.json`)**: React 18, TypeScript 5, Vite 5, Tailwind CSS 3, Radix UI, CVA, clsx/tailwind-merge, TanStack Query 5, Axios, React Router 6, Tiptap 2 (ProseMirror JSON), Lucide, Sonner, date-fns. Tests: Vitest 2 + React Testing Library + jsdom.

**Infra**: Docker multi-stage builds, Nginx SPA fallback + `/api` reverse proxy, `docker-compose.yml` (Postgres 16, optional Redis `cache` profile, backend, frontend). Redis is optional and not used by application code.

## 3. Project structure

```text
backend/src/main/java/com/youdemy/
  auth/         AuthController, AuthService, auth DTOs
  common/       ApiResponse, ErrorResponse, PagedResponse, BaseEntity, exceptions, GlobalExceptionHandler
  config/       SecurityConfig, JwtService, JwtAuthenticationFilter, CorsProperties, DatabaseUrlEnvironmentPostProcessor
  dashboard/    DashboardController, DashboardService, DTOs
  notes/        NoteController, NoteCollectionController, PlaylistNoteController, VideoNoteController,
                NoteService, NoteCollectionService, NoteEntity, NoteCollectionEntity, repositories, DTOs
  playlist/     PlaylistController, PlaylistImportService, PlaylistService, PlaylistQueryService,
                PlaylistAccessService, entities, repositories, DTOs
  progress/     ProgressController, ProgressService, UserVideoProgressEntity
  user/         UserEntity, UserService, UserDetailsServiceImpl, UserRepository, UserDto
  video/        VideoController, VideoEntity, VideoMapper, VideoRepository, VideoDto
  whiteboard/   WhiteboardController, WhiteboardService, WhiteboardEntity, WhiteboardRepository, DTOs
  youtube/      YouTubeUrlParser, YouTubeApiClient, YouTubeRestClient, YouTubeService, DTOs
backend/src/main/resources/
  application.yml, application-local.yml (H2), application-docker.yml
  db/migration/V1..V8__*.sql
backend/src/test/  JUnit 5 + MockMvc/H2 integration tests; Testcontainers PostgreSQL migration tests
frontend/src/
  lib/api.ts            Axios instance, Bearer token interceptor, envelope helpers
  hooks/useApi.ts       TanStack Query hooks + cache invalidation
  types/api.ts          Shared response/DTO interfaces (keep in sync with backend DTOs)
  auth/AuthContext.tsx  Token persistence, auth state, unauthorized event
  components/           layout, playlists, notes (CollectionExplorer, NotesEditor, PlaylistNotesSection, ...), video, whiteboards (WhiteboardCanvas, WhiteboardCard, canvasAdapter), ui
  pages/                Dashboard, PlaylistLibrary, Learning, Notes, NoteEditor, Whiteboards, WhiteboardEditor, RecentlyWatched, Completed, Settings, auth
  __tests__/            Vitest + RTL suites
docs at root: README.md, DEPLOYMENT.md, PROGRESS.md, AGENTS.md, CURRENT_STATUS.md, NEXT_TASK.md, CHANGELOG.md
```

## 4. Architecture and design patterns

- **Layered packages by domain**: controller (thin HTTP + validation) → service (business rules, `@Transactional`) → repository (Spring Data JPA); DTOs for API boundary, entities for persistence.
- **Response envelope**: all success responses use `ApiResponse<T>(success, data, message, timestamp)`; errors use `ErrorResponse(success=false, code, message, fieldErrors?, timestamp, path)` via `GlobalExceptionHandler`. Paged lists use `PagedResponse<T>(content, page, size, totalElements, totalPages)` inside `data`.
- **Identity**: `UserService.currentUserId()` derives the caller from `SecurityContextHolder` (subject = user UUID). Never accept a user ID from a request parameter/body. JWT (HS384) is attached as `Authorization: Bearer <token>`; frontend stores it as `localStorage['youdemy.token']`.
- **IDOR protection**: `PlaylistAccessService.requireOwnedPlaylist` / `requireOwnedVideo` centralize library checks; notes and collections use `findByIdAndUserId` / `findDetailByIdAndUserId`. Cross-user access returns `404 ResourceNotFoundException`, not `403`.
- **Shared YouTube metadata, per-user library**: `playlists` and `videos` are shared; `user_playlists`, `user_video_progress`, `notes`, and `note_collections` are per-user. Import uses a per-YouTube-playlist in-memory `ReentrantLock` around a `TransactionTemplate` to avoid duplicate metadata (single-instance only).
- **Independent notes**: notes own their lifecycle. `video_id`, `source_playlist_id`, and `collection_id` are nullable FKs with `ON DELETE SET NULL`. `source_type` is `STANDALONE | PLAYLIST | VIDEO`; `source_playlist_title` / `source_video_title` keep historical labels. `@Version` on `notes` provides optimistic locking (stale write → HTTP 409). `position` is playlist-scoped, not collection-scoped.
- **Collections are organizational only**: `note_collections` is a user-owned tree (`parent_id`, case-insensitive unique sibling names, PostgreSQL cycle-prevention trigger). Deleting a collection reparents direct children and unassigns direct notes; it never deletes notes or descendant collections. Each `(user_id, playlist_id)` may have one auto root collection (`name_customized` controls resync renaming).
- **Independent whiteboards**: `whiteboards` belongs directly to `users` with no FKs to learning tables; `document_data` is JSONB (≤5 MB, shape-checked) with `@Version` optimistic locking (stale save → 409). Excalidraw-specific code is isolated behind `frontend/src/components/whiteboards/canvasAdapter.ts`; WB-0/WB-1 deliver the foundation and dashboard CRUD, while editor toolbars, autosave, and export are deferred to WB-2–WB-6.
- **Frontend data layer**: TanStack Query caches keyed in `useApi.ts`; mutations invalidate affected query keys. Axios interceptor clears the token and dispatches `youdemy:unauthorized` on 401. Routes are lazy-loaded in `App.tsx`; `@/` aliases `frontend/src`.

## 5. Coding conventions

- Java 21, 4-space indentation, `com.youdemy.<domain>.{controller,dto,entity,repository,service}` packages, Lombok `@RequiredArgsConstructor` / `@Getter` / `@Setter`, constructor injection. Use records for DTOs and `Optional` for lookups. Custom exceptions extend `AppException` with an HTTP status and stable uppercase `code`.
- TypeScript strict mode, functional components, named exports, `@/` path alias, Tailwind utility classes with shadcn-style UI primitives in `components/ui/`. Type API payloads in `types/api.ts`; use `unwrap` and `getErrorMessage` from `lib/api.ts`.
- Keep `frontend/src/types/api.ts` in sync with backend DTO field names (camelCase JSON). Do not introduce a second API envelope or error shape.
- Prefer small, targeted changes that match surrounding style. Do not rename public endpoints, DTO fields, or DB columns without explicit approval.

## 6. Backend guidelines

- Add a Flyway migration for **every** schema change; never edit an applied migration (Flyway checksums fail). Name files `V<n>__<snake_case_description>.sql`, make data backfills guarded/idempotent, and keep JPA entities in exact sync with SQL (`ddl-auto: validate` in default/docker/test-on-PG profiles).
- All new endpoints require authentication by default (`SecurityConfig` permits only `/api/auth/register`, `/api/auth/login`, `/actuator/health`, `/actuator/info`).
- Resolve the user from `UserService.currentUserId()`, then check ownership in the service before returning or mutating any user-owned resource.
- Mutating service methods are `@Transactional`; read-only class-level `@Transactional(readOnly = true)` is the default pattern. `open-in-view: false` — initialize lazy relations inside the transaction (e.g. `@EntityGraph` or explicit fetch queries).
- Validate inputs with Bean Validation (`@Valid`) and normalize/trim strings in services; return `409 CONFLICT` for unique/version conflicts and `400 BAD_REQUEST` for malformed semantics.
- Mock `YouTubeApiClient` in tests so no YouTube quota is used.

## 7. Frontend guidelines

- Use `useApi.ts` hooks rather than raw `api` calls in components; add cache invalidations to mutations that affect other views.
- Handle loading, error (with Retry), and empty states. Show server messages with `getErrorMessage` and `toast`.
- For rich text, store structured TipTap/ProseMirror JSON (`contentFormat: 'JSON'`); render legacy `HTML` safely. Notes autosave with debounce and send the current `version` for conflict detection; never silently overwrite a 409.
- `/notes` always opens the Collections explorer; there is no view switcher or grouped-by-playlist UI. `?view=collections&collection=<uuid>` URL state is retained for existing links, with `collection` selecting the active collection.
- Verify with `npm run typecheck`, `npm test`, and `npm run build`.

## 8. Database conventions and relationships

PostgreSQL (Compose 16; Layerbase 19.0), UUID PKs generated by Hibernate (`GenerationType.UUID`), `TIMESTAMPTZ` timestamps in UTC, `created_at` from `BaseEntity` via `@CreatedDate`, `updated_at` where mutable via `@LastModifiedDate`.

| Table | Owner / scope | Key relationships |
| --- | --- | --- |
| `users` | account | `id`; unique `lower(email)` |
| `playlists` | shared | unique `youtube_playlist_id` |
| `videos` | shared | `playlist_id → playlists(id) ON DELETE CASCADE`; unique `(playlist_id, youtube_video_id)` |
| `user_playlists` | per user | `user_id`, `playlist_id` (unique pair), `last_watched_video_id → videos ON DELETE SET NULL` |
| `user_video_progress` | per user | `(user_id, video_id)` unique; `created_at` added in V2 |
| `notes` | per user | optional `video_id`, `source_playlist_id`, `collection_id` (all `ON DELETE SET NULL`); `@Version version`; `position` playlist-scoped |
| `note_collections` | per user | optional `parent_id` self-FK `ON DELETE SET NULL`, optional `playlist_id → playlists ON DELETE SET NULL` (partial unique `(user_id, playlist_id)`), `name_customized`; cycle-prevention trigger |
| `whiteboards` | per user | `user_id → users ON DELETE CASCADE`; JSONB `document_data`, `thumbnail_url`, `is_favorite`, `@Version version`; no learning-module FKs |

Do not cascade-delete notes or collections. See migrations `V1`–`V8` for indexes, constraints, cycle trigger, and backfills.

## 9. API conventions

Base path `/api`; JSON only. All write responses return the created/updated entity in `data` (or `data: null` for deletes). Pagination uses `page` (0-based), `size`, `q`, `sort` query parameters. Current endpoint inventory:

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- Playlists: `POST /api/playlists/import`, `GET /api/user/playlists`, `GET /api/playlists/{id}`, `DELETE /api/playlists/{id}/remove`, `PUT /api/playlists/{id}/last-watched`, `POST /api/playlists/{id}/resync`, `GET /api/playlists/{id}/videos`, `GET /api/playlists/{id}/progress`
- Progress: `POST /api/videos/{id}/complete`, `POST /api/videos/{id}/uncomplete`
- Notes: `POST /api/notes`, `GET /api/notes`, `GET /api/notes/groups`, `GET /api/notes/search`, `GET /api/notes/{id}`, `PUT /api/notes/{id}`, `DELETE /api/notes/{id}`, `PATCH /api/notes/{id}/source`, `PATCH /api/notes/{id}/collection`
- Playlist notes: `GET /api/playlists/{playlistId}/notes`, `POST /api/playlists/{playlistId}/notes`, `PUT /api/playlists/{playlistId}/notes/reorder`
- Video notes: `GET /api/videos/{videoId}/notes`, `PUT /api/videos/{videoId}/notes`
- Collections: `GET /api/note-collections`, `POST /api/note-collections`, `PUT /api/note-collections/{id}`, `PATCH /api/note-collections/{id}/parent`, `DELETE /api/note-collections/{id}`, `GET /api/note-collections/{id}/notes`, `GET /api/note-collections/unorganized/notes`
- Whiteboards: `GET /api/whiteboards`, `POST /api/whiteboards`, `GET /api/whiteboards/{id}`, `PUT /api/whiteboards/{id}`, `PATCH /api/whiteboards/{id}`, `POST /api/whiteboards/{id}/duplicate`, `DELETE /api/whiteboards/{id}`

When adding an endpoint, update the controller, service, DTOs, `frontend/src/types/api.ts` / `useApi.ts` if consumed, tests, and the API table in `README.md`.

## 10. Authentication and authorization rules

- Public: register, login, actuator health/info. Everything else requires a valid JWT.
- Passwords are BCrypt-hashed; JWT secret must be ≥32 characters (`JWT_SECRET`).
- Every service method must scope reads and writes by `currentUserId()`; no trust in client-supplied user IDs, collection ownership, or playlist ownership.
- Another user's resources return `404`, not `403` or leaked metadata.
- Removing a playlist detaches its notes (keeps content/snapshots) but does **not** delete its collections, nested collections, or notes.

## 11. Testing requirements

- Backend: `cd backend && ./mvnw.cmd test` (`./mvnw test` on Unix). H2 in-memory with `ddl-auto: create-drop` and Flyway disabled, `@Transactional` per-test isolation, MockMvc against `ApiResponse`, `@MockBean YouTubeApiClient`. `PostgresMigrationTest` and `V7BackfillMigrationTest` use Testcontainers and auto-skip without Docker.
- Frontend: `cd frontend && npm test`, `npm run typecheck`, `npm run build`. Vitest + RTL with a QueryClient/MemoryRouter test harness in `src/test/utils.tsx`.
- Add or update tests for every behavioral change, especially ownership isolation, idempotency/backfills, and note/collection preservation on deletion. Do not claim PostgreSQL or Docker verification unless it actually ran.

## 12. Build and execution commands

```bash
# Backend (from backend/)
./mvnw.cmd test                                     # or ./mvnw test
./mvnw.cmd package                                  # or ./mvnw package
./mvnw.cmd spring-boot:run                          # PostgreSQL + Flyway (default)
./mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"  # H2 file, no DB needed

# Frontend (from frontend/)
npm install
npm run dev                 # http://localhost:5173, proxies /api to :8080
npm test
npm run typecheck
npm run build

# Root
docker compose up --build
docker compose --profile cache up -d                # optional Redis
```

## 13. Environment configuration

Copy `.env.example` → `.env` (gitignored; never commit real credentials). Spring Boot imports root `.env` automatically when started from `backend/`; environment variables take precedence. `DatabaseUrlEnvironmentPostProcessor` converts standard `postgresql://user:pass@host:5432/db?sslmode=require` strings to JDBC. If credentials are embedded in `DATABASE_URL`, remove `DATABASE_USERNAME`/`DATABASE_PASSWORD` or make them match; URL-encode special characters.

Required/important variables: `DATABASE_URL`, `JWT_SECRET` (≥32 chars), `YOUTUBE_API_KEY` (needed for new imports/resync), `APP_CORS_ALLOWED_ORIGINS`, `VITE_API_BASE_URL` (build-time for deployed frontend; `/api` locally). See `README.md` for the full list and `.env.example` for defaults.

## 14. Restrictions — do not change without explicit approval

- Do not edit or delete applied Flyway migrations (`V1`–`V6`, and `V7`/`V8` once applied); add a new numbered migration instead.
- Do not remove or weaken per-user ownership checks, `ON DELETE SET NULL` note preservation, or the collection cycle trigger.
- Do not cascade-delete notes when deleting a playlist, video, or collection.
- Do not change `source_type`, video/playlist links, snapshots, or playlist-scoped `position` when reorganizing notes with `collection_id`.
- Do not commit `.env`, real credentials, `backend/data/youdemy.mv.db`, `target/`, or `node_modules/`.
- Do not rebuild the architecture, replace the API envelope, or introduce an ORM/state-management rewrite without approval.
- Do not commit/push or deploy changes without user confirmation; check `CURRENT_STATUS.md` for uncommitted work first.
