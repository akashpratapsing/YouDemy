# YouDemy

YouDemy turns YouTube playlists into a focused learning tracker. Import a playlist, watch videos in an embedded player, mark progress, take private rich-text notes, and resume exactly where you left off.

The project is a production-oriented monorepo:

- `backend/` — Java 21 / Spring Boot 3 REST API with JWT auth, PostgreSQL, Flyway, and YouTube Data API integration
- `frontend/` — React 18 / TypeScript SPA with Tailwind CSS, shadcn-style components, TanStack Query, Tiptap, and the YouTube IFrame Player API

> No real credentials are committed. `.env.example` contains placeholders only.

---

## Features

### Learning workflow
- Import playlists from standard YouTube playlist URLs, watch URLs with `list=`, youtu.be links, or a bare playlist ID
- Metadata, paginated video items, private/deleted video filtering, and batched duration lookup via YouTube Data API v3
- Shared playlist metadata is fetched once and reused for every user who imports the same playlist
- Idempotent complete/uncomplete operations with per-user progress and dashboard statistics
- Resume from the last watched video, with deep links via `?video=<id>`
- Manual "Sync with YouTube" to refresh a playlist
- Private, versioned rich-text notes with optimistic stale-write protection and debounced autosave

### Independent notes
- Dedicated `/notes` Collections explorer with search, nested folders, and unorganized/collection views
- Standalone notes, playlist notes, and video notes live in one place; removing a playlist or video never deletes a note
- Playlist notes can be created directly from a playlist; video notes keep their parent playlist association and appear in playlist/global views
- Structured TipTap/ProseMirror JSON editor with legacy HTML support, debounced autosave, and saved/saving/error/retry/conflict states
- Source snapshots and a detach action preserve context after the original playlist or video disappears
- Strict per-user ownership checks and optimistic versioning isolate notes between accounts

### Notes collections
- Private hierarchical collections with unlimited nesting, cycle protection, and unique sibling names
- Collections are organizational only: they never change note source metadata, snapshots, detach behavior, or playlist-scoped ordering
- One stable root collection per imported playlist, initially named after the playlist; re-imports reuse it and resync renames it unless you renamed the collection
- Playlist notes default into their playlist's collection; standalone notes stay unorganized unless assigned; manual moves and unassigning remain available
- Removing a playlist or deleting a collection never deletes notes or subcollections

### Whiteboards (WB-0 – WB-7)
- Independent `/whiteboards` section with no dependency on playlists, videos, notes, or note collections
- Create, open, rename, duplicate, and delete boards; search, sort, and grid/list views
- User-owned JSONB canvas documents with optimistic versioning and per-user ownership checks
- Core canvas editor behind `frontend/src/components/whiteboards/canvasAdapter.ts`: infinite pan/zoom with reset/fit and grid, freehand drawing, element eraser, shapes (rectangle/diamond/ellipse/line/arrow), text and sticky notes, selection/move/resize/delete, contextual styling, and Excalidraw-native undo/redo; autosave/persistence, bound connectors and mind maps, layers/alignment, and PNG/SVG/PDF export (WB-3–WB-6)
- WB-7 stabilization/QA: `READY WITH LIMITATIONS`; see `docs/WHITEBOARD_FINAL_QA_REPORT.md`, `docs/WHITEBOARD_V1_RELEASE_CHECKLIST.md`, and `docs/WHITEBOARD_KNOWN_LIMITATIONS.md` (PDF export is rasterized artwork, not selectable vector text)

### UI/UX
- Responsive premium dashboard with light/dark themes
- Two-panel learning page: searchable video list + player + notes
- Playlist library with search, status filters, and sorting
- Recently watched and completed-video views
- Toast feedback, skeleton loading states, empty/error states, and protected routes

### Security & correctness
- BCrypt password hashing, short-lived HS384 JWT access tokens, rotating opaque refresh tokens in an HttpOnly cookie, Spring Security with explicit credentialed CORS and origin/custom-header CSRF checks
- Every playlist, video, note, and progress operation checks ownership
- Consistent `ApiResponse<T>` envelope and structured error responses
- Flyway-managed schema with UUID primary keys and uniqueness constraints
- Per-playlist import locking to prevent concurrent import races

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Radix UI, CVA, TanStack Query, Axios, React Router, Lucide, Tiptap, Sonner, Vitest, RTL |
| Backend | Java 21, Spring Boot 3.3, Spring Web, Spring Security, Spring Data JPA/Hibernate, Bean Validation, Flyway, JJWT, Lombok, JUnit 5, Mockito, H2, Testcontainers |
| Data | PostgreSQL 16, optional Redis 7 (Compose profile `cache`) |
| Infra | Docker, Docker Compose, Nginx |

---

## Architecture overview

Two independent applications share a JSON contract (`ApiResponse<T>` / `ErrorResponse`) and a PostgreSQL database; there is no shared runtime library.

```text
Browser (React SPA)
  │  Axios + in-memory Bearer JWT, HttpOnly refresh cookie, TanStack Query cache
  ▼  /api (Vite dev proxy or Nginx reverse proxy)
Spring Boot REST API
  ├─ auth/config      JWT access tokens, rotating refresh tokens, CORS/CSRF, DATABASE_URL conversion
  ├─ youtube          URL parsing → Data API v3 client → orchestration
  ├─ playlist         shared playlists/videos, per-user library, import lock, resync
  ├─ progress         per-user completion aggregation + dashboard
  ├─ notes            independent notes, versioning, source snapshots, ordering
  ├─ note collections user-owned tree + auto playlist linkage
  └─ whiteboard       independent user-owned JSONB boards with versioned saves
  │  Hibernate/JPA + Flyway (V1–V9)
  ▼
PostgreSQL (shared playlist metadata; all user data scoped by user_id)
```

The caller's identity always comes from the JWT subject via `UserService.currentUserId()`; `PlaylistAccessService` and user-scoped repository queries enforce ownership. Notes and collections use nullable foreign keys with `ON DELETE SET NULL`, so removing a playlist or video preserves note content. Flyway runs before Hibernate validation on startup.

Access tokens are short-lived (15 minutes by default) and kept in memory in the browser; refresh tokens are 256-bit random opaque values whose SHA-256 hashes alone are stored in `refresh_tokens`. Login/register/refresh set a `HttpOnly`, `SameSite=Lax`, `Path=/api/auth` cookie (`Secure` in Docker/production over HTTPS). Refresh rotates the token in a transaction, detects reuse by revoking the whole token family, and requires explicit CORS-allowed `Origin`/`Referer` plus `X-Requested-With: XMLHttpRequest` on cookie-authenticated POSTs. The frontend single-flights 401 refresh/retry and restores a session from the cookie on reload; no token is ever written to `localStorage` or `sessionStorage`.

---

## Prerequisites

- Node.js 20+ and npm
- Java 21 (JDK)
- Maven 3.9+ or the included Maven wrapper (`mvnw` / `mvnw.cmd`) — no global Maven install required
- Docker + Docker Compose (for containerized run / migration test)
- A YouTube Data API v3 key with the YouTube Data API enabled

Maven commands below use the included wrapper (`.\mvnw.cmd` on Windows, `./mvnw` on macOS/Linux), so you do not need `mvn` on your PATH.

---

## Quick start (local development)

### 1. Configure environment

```bash
cp .env.example .env
```

Fill in at minimum:

```dotenv
DATABASE_URL=jdbc:postgresql://localhost:5432/youdemy
DATABASE_USERNAME=youdemy
DATABASE_PASSWORD=change-me
DATABASE_NAME=youdemy
JWT_SECRET=replace-with-at-least-32-random-characters
YOUTUBE_API_KEY=your-youtube-data-api-v3-key
APP_CORS_ALLOWED_ORIGINS=http://localhost:5173
VITE_API_BASE_URL=/api
```

Generate a strong JWT secret, for example:

```bash
openssl rand -base64 48
```

When you run the backend locally from `backend/`, Spring Boot automatically imports the root `.env` file. Restart the backend after changing it. Environment variables still take precedence over `.env` values.

### 2. Start PostgreSQL

```bash
docker compose up -d postgres
```

Flyway applies `V1`–`V9` automatically on backend startup (see `CURRENT_STATUS.md` for the version currently applied to the configured database). V3 backfills existing video notes as `VIDEO` notes, V4 keeps playlist snapshots, V5 adds playlist ordering, V6 adds the hierarchical note-collection tree, V7 creates one stable root collection per imported playlist and backfills existing playlist notes without rewriting note content, V8 adds the independent user-owned `whiteboards` table, and V9 adds `refresh_tokens` for rotating refresh sessions.

**No PostgreSQL installed?** Use the file-backed H2 local profile instead. No Docker or database setup is required:

```powershell
cd backend
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

On macOS/Linux, use `./mvnw spring-boot:run -Dspring-boot.run.profiles=local` instead. In PowerShell, keep the quotes around the `-D` argument; otherwise PowerShell splits it at the dots.

This profile creates the schema from the JPA entities and stores data in `backend/data/youdemy.mv.db`, so accounts, playlists, progress, and notes survive backend restarts. It is for local development only; production and Compose use PostgreSQL. Playlist import still requires a valid `YOUTUBE_API_KEY`.

To reset local H2 data, stop the backend and delete `backend/data/youdemy.mv.db`.

### 3. Run the backend

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

The API listens on <http://localhost:8080>. Health check: <http://localhost:8080/actuator/health>.

### 4. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>.

No `frontend/.env` is required: the Vite dev server proxies `/api` requests to `http://localhost:8080`. In Docker Compose, Nginx performs the same proxying to the `backend` service.

---

## Quick start (Docker Compose)

```bash
cp .env.example .env
# edit .env with real JWT_SECRET, DATABASE_PASSWORD, and YOUTUBE_API_KEY
docker compose up --build
```

| Service | URL |
| --- | --- |
| Frontend | <http://localhost:3000> |
| Backend API | <http://localhost:8080/api> |
| PostgreSQL | `localhost:5432` |

Redis is optional:

```bash
docker compose --profile cache up -d
```

To stop and remove database data:

```bash
docker compose down -v
```

---

## API overview

All responses use:

```json
{ "success": true, "data": {}, "message": "...", "timestamp": "..." }
```

Errors use a matching envelope with `code`, `message`, optional `fieldErrors`, `path`, and `timestamp`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create account, returns JWT and sets refresh cookie |
| POST | `/api/auth/login` | Sign in, returns JWT and sets refresh cookie |
| POST | `/api/auth/refresh` | Rotate refresh cookie, return a new JWT (401 + clear cookie on invalid/reused/expired token) |
| POST | `/api/auth/logout` | Revoke the current refresh token and clear cookie |
| POST | `/api/auth/logout-all` | Revoke all refresh tokens for the current user and clear cookie |
| GET | `/api/auth/me` | Current user |
| POST | `/api/playlists/import` | Import a YouTube playlist URL |
| GET | `/api/user/playlists` | Current user's playlists |
| GET | `/api/playlists/{id}` | Playlist summary |
| DELETE | `/api/playlists/{id}/remove` | Remove from library (progress retained; notes detached, collections/nested folders/notes preserved) |
| PUT | `/api/playlists/{id}/last-watched` | Set resume point |
| POST | `/api/playlists/{id}/resync` | Refresh from YouTube and sync auto collection name unless customized |
| GET | `/api/playlists/{id}/videos` | Paginated videos with completion state |
| GET | `/api/playlists/{id}/progress` | Progress summary |
| POST | `/api/videos/{id}/complete` | Mark complete (idempotent) |
| POST | `/api/videos/{id}/uncomplete` | Mark incomplete (idempotent) |
| GET | `/api/videos/{id}/notes` | Get private note |
| PUT | `/api/videos/{id}/notes` | Upsert note with optional `version` (legacy-compatible) |
| POST | `/api/notes` | Create a note (`STANDALONE`, `PLAYLIST`, or `VIDEO`; optional `collectionId`) |
| GET | `/api/notes` | List notes with `filter` (`all`, `standalone`, `playlist`, `video`, `recent`), `q`, `sort`, `page`, `size` |
| GET | `/api/notes/groups` | Notes grouped by playlist plus a standalone group |
| GET | `/api/notes/search` | Search notes by title/content |
| GET | `/api/notes/{id}` | Get note detail and source metadata |
| PUT | `/api/notes/{id}` | Update title/content with optional `version` |
| DELETE | `/api/notes/{id}` | Delete a note |
| PATCH | `/api/notes/{id}/source` | Detach a note from its playlist/video source |
| PATCH | `/api/notes/{id}/collection` | Assign or unassign (`collectionId: null`) a note's collection |
| GET | `/api/playlists/{playlistId}/notes` | List playlist notes (includes video notes from that playlist) |
| POST | `/api/playlists/{playlistId}/notes` | Create a playlist-level note |
| PUT | `/api/playlists/{playlistId}/notes/reorder` | Set contiguous playlist-scoped positions |
| GET | `/api/note-collections` | List collection tree with direct and total note counts |
| POST | `/api/note-collections` | Create collection with optional `parentId` |
| PUT | `/api/note-collections/{id}` | Rename collection (marks it as user-customized) |
| PATCH | `/api/note-collections/{id}/parent` | Move collection with cycle and sibling-name checks |
| DELETE | `/api/note-collections/{id}` | Delete collection only; children reparent, notes unassign |
| GET | `/api/note-collections/{id}/notes` | Paginated notes directly in a collection |
| GET | `/api/note-collections/unorganized/notes` | Paginated notes with no collection |
| GET | `/api/user/dashboard` | Stats, continue-learning, recent activity |
| GET | `/api/user/recently-watched` | Recently accessed playlists |
| GET | `/api/user/completed-videos` | Completed video activity |
| GET | `/api/whiteboards` | Current user's whiteboards (`q`, `sort`) |
| POST | `/api/whiteboards` | Create a whiteboard with an empty canvas document |
| GET | `/api/whiteboards/{id}` | Get a whiteboard with its canvas document and version |
| PUT | `/api/whiteboards/{id}` | Update title and/or `documentData` with optional `expectedVersion` (409 on stale version) |
| PATCH | `/api/whiteboards/{id}` | Update selected metadata (`title`, `isFavorite`, `thumbnailUrl`) |
| POST | `/api/whiteboards/{id}/duplicate` | Duplicate a whiteboard and its canvas document |
| DELETE | `/api/whiteboards/{id}` | Delete a whiteboard |

Send the short-lived access JWT as `Authorization: Bearer <token>`. Cookie-authenticated auth POSTs (`/api/auth/refresh`, `/api/auth/logout`, `/api/auth/logout-all`) require an allowed `Origin`/`Referer` and `X-Requested-With: XMLHttpRequest`; the SPA sends both automatically.

---

## Configuration

Environment variables are read by Spring Boot from `application.yml`:

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `jdbc:postgresql://localhost:5432/youdemy` | JDBC URL or a standard `postgresql://user:pass@host:5432/db?sslmode=require` connection string; credentials in the string are used when the variables below are not set |
| `DATABASE_USERNAME` | `youdemy` | DB user; override the user embedded in `DATABASE_URL` if set |
| `DATABASE_PASSWORD` | `change-me` | DB password; override the password embedded in `DATABASE_URL` if set |
| `DATABASE_NAME` | `youdemy` | Compose Postgres database name |
| `JWT_SECRET` | dev placeholder | HS384 signing secret; set a long random value |
| `SPRING_PROFILES_ACTIVE` | default (PostgreSQL) | Set to `local` to use file-backed H2; no database install needed |
| `JWT_ACCESS_MINUTES` | `15` | Access JWT lifetime in minutes |
| `JWT_REFRESH_DAYS` | `30` | Refresh token lifetime in days |
| `JWT_REFRESH_COOKIE_NAME` | `youdemy_refresh` | HttpOnly refresh cookie name |
| `JWT_REFRESH_COOKIE_SECURE` | `false` (`true` in `docker` profile) | Send refresh cookie only over HTTPS; enable for deployed HTTPS |
| `JWT_REFRESH_COOKIE_SAME_SITE` | `Lax` | Refresh cookie `SameSite` attribute |
| `JWT_REFRESH_COOKIE_PATH` | `/api/auth` | Refresh cookie `Path` |
| `JWT_REFRESH_COOKIE_DOMAIN` | unset | Optional refresh cookie domain |
| `YOUTUBE_API_KEY` | empty | YouTube Data API v3 key |
| `APP_CORS_ALLOWED_ORIGINS` | localhost:5173,localhost:3000 | Explicit CORS and refresh-cookie CSRF origin allow-list (never `*`) |
| `SERVER_PORT` | `8080` | Backend port |
| `VITE_API_BASE_URL` | `/api` | API base URL baked into the SPA; Vite proxies `/api` in dev and Nginx proxies it in Docker |

If `DATABASE_URL` contains embedded credentials (`postgresql://user:password@host:5432/db`), remove the `DATABASE_USERNAME` and `DATABASE_PASSWORD` lines entirely; otherwise those variables override the credentials in the URL and you will see `FATAL: password authentication failed`. URL-encode special characters in an embedded password (`@` → `%40`, `#` → `%23`, `/` → `%2F`). Alternatively, remove `user:password@` from the URL and set `DATABASE_USERNAME` / `DATABASE_PASSWORD` with the raw values.

Important: without `YOUTUBE_API_KEY`, importing a new playlist returns `503 YOUTUBE_API_ERROR` with a clear message. Playlists already in the database can still be opened because their metadata is cached locally.

---

## Testing

### Backend

```powershell
cd backend
.\mvnw.cmd test
```

- JUnit 5 + MockMvc integration tests use H2 with Flyway disabled
- `@Transactional` keeps each test isolated
- `PostgresMigrationTest` and `V7BackfillMigrationTest` use Testcontainers and automatically skip when Docker is unavailable
- YouTube API calls are mocked; no quota is consumed by the test suite
- Auth integration tests cover rotation, reuse detection, hash-only storage, cookie attributes, expiry, CSRF rejection, and logout-all isolation

Current result: **65 tests run, 0 failures, 0 errors, 4 skipped** (skipped tests require Docker).

### Frontend

```bash
cd frontend
npm test
npm run typecheck
npm run build
```

Vitest + React Testing Library cover authentication flows (in-memory access token, cookie session restore, logout, legacy token cleanup), Axios 401 single-flight refresh/retry and CSRF/cookie headers, playlist rendering/filtering/import, learning-page resume/navigation/completion, video-note autosave/retry/conflict handling, the collections-only notes page and editor (search, create, title autosave, detach, delete), playlist notes, the nested collections explorer, whiteboard dashboard/editor/canvas adapter, and loading/error states.

Current result: **118 tests passed across 16 files**, TypeScript check and production build succeed.

---

## Project structure

```text
.
├── backend/
│   ├── Dockerfile
│   ├── mvnw
│   ├── mvnw.cmd
│   ├── .mvn/wrapper/maven-wrapper.properties
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/youdemy/
│       │   ├── auth/         registration, login, refresh rotation, logout, /me
│       │   ├── config/       security, JWT, CORS
│       │   ├── common/       envelope, errors, exceptions
│       │   ├── dashboard/    stats and activity
│       │   ├── notes/        independent notes, versioning, source detach
│       │   ├── playlist/     import, query, access checks
│       │   ├── progress/     completion aggregation
│       │   ├── user/         user directory
│       │   ├── video/        video listing
│       │   ├── whiteboard/   independent user-owned boards
│       │   └── youtube/      URL parsing, API client, orchestration
│       └── resources/
│           ├── application.yml
│           ├── application-local.yml
│           └── db/migration/
│               ├── V1__initial_schema.sql
│               ├── V2__add_created_at_to_user_video_progress.sql
│               ├── V3__independent_notes.sql
│               ├── V4__playlist_notes.sql
│               ├── V5__note_ordering.sql
│               ├── V6__note_collections.sql
│               ├── V7__auto_playlist_collections.sql
│               ├── V8__whiteboards.sql
│               └── V9__refresh_tokens.sql
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/
│       ├── __tests__/        Vitest/RTL suites
│       ├── auth/             AuthProvider
│       ├── components/       UI, layout, playlists, notes, video
│       ├── hooks/            TanStack Query hooks
│       ├── pages/            dashboard, library, learning, notes, note editor, settings, auth
│       ├── test/             test setup and helpers
│       └── types/            shared API types
├── docker-compose.yml
├── .env.example
├── AGENTS.md
├── CHANGELOG.md
├── CURRENT_STATUS.md
├── DEPLOYMENT.md
├── NEXT_TASK.md
├── PROGRESS.md
└── README.md
```

---

## Data model

Flyway migrations `V1`–`V9` create and evolve:

- `users` — credentials and account metadata
- `playlists` — shared YouTube playlist metadata
- `videos` — ordered videos belonging to a playlist
- `user_playlists` — per-user library association, last access, last watched video
- `user_video_progress` — per-user completion state
- `notes` — per-user notes with structured JSON or legacy HTML content, a `@Version` column for optimistic locking, optional `video_id` / `source_playlist_id`, `source_type`, title, content format, source snapshot fields, playlist `position`, and an optional `collection_id`
- `note_collections` — per-user folders with a self-referencing `parent_id`, unique sibling names, a database trigger that rejects cycles, plus an optional per-user `playlist_id` (unique where not null) and `name_customized` flag for automatic playlist collections
- `whiteboards` — per-user boards with a JSONB `document_data` payload, `thumbnail_url`, `is_favorite`, and `@Version version`; no foreign keys to learning tables
- `refresh_tokens` — per-user rotating opaque sessions with a unique SHA-256 `token_hash`, `family_id`, `expires_at`, `revoked_at`, `last_used_at`, `replaced_by_id`, `user_agent`, and `ip_address`

Indexes cover user lookups, playlist/video ownership, progress aggregation, note listing by user/update time/source, and collection trees. `video_id` and `source_playlist_id` use `ON DELETE SET NULL`, so deleting a source never deletes a note. Deleting a collection unassigns its own notes and reparents its direct children; notes are never cascade-deleted with a collection.

---

## Notes on design decisions

- **Shared playlist rows:** multiple users importing the same YouTube playlist reuse one `playlists` row and one set of `videos`; only the `user_playlists` association is per-user.
- **Import locking:** a per-playlist `ReentrantLock` surrounds a `TransactionTemplate`, so two concurrent imports cannot create duplicate metadata.
- **Optimistic notes:** the backend rejects stale `version` values with HTTP 409, and the frontend sequences autosaves so an older response cannot overwrite a newer one.
- **Independent notes:** notes own their lifecycle. `video_id` and `source_playlist_id` are nullable with `ON DELETE SET NULL`; V3 backfilled legacy video notes, and V4 keeps playlist associations/snapshots so video notes and playlist notes can be listed by playlist while remaining independent.
- **Collections are organizational only:** `notes.collection_id` does not change `source_type`, video/playlist links, snapshots, detach behavior, or playlist-scoped `position`. The Notes page opens directly into the Collections explorer; the former grouped-by-playlist UI was removed (`GET /api/notes/groups` remains on the API).
- **Automatic playlist collections:** importing/re-importing a playlist creates or reuses one root collection linked to `(user_id, playlist_id)`; resync renames it only while `name_customized = false`, and explicit collection rename sets that flag. Playlist notes default into this collection, standalone notes stay unorganized unless assigned, and removing a playlist leaves its collections, nested folders, and notes intact.
- **Rotating refresh sessions:** only the SHA-256 hash of a 256-bit random refresh token is stored; rotation is transactional and reuse revokes the whole token family and clears the cookie. Revoked/expired/reused tokens and disabled users cannot renew; debug logs never contain token values.
- **Ownership first:** access checks run before returning playlist, video, progress, note, or whiteboard data; another user's resources return 404 rather than leaking existence.
- **Independent whiteboards:** `whiteboards` belongs directly to `users` with no learning-module foreign keys; document payloads are size-limited and shape-checked, `@Version` rejects stale saves with 409, and Excalidraw-specific code stays behind `canvasAdapter.ts`.

---

## Deployment (Render)

See `DEPLOYMENT.md` for the full step-by-step guide. Key settings:

| Service | Root Directory | Dockerfile Path | Notes |
| --- | --- | --- | --- |
| Backend | `backend` | `Dockerfile` | Fixes the `/pom.xml` and `/src` not found errors caused by building from the repo root. Health check: `/actuator/health`. |
| Frontend | `frontend` | `Dockerfile` | Pass `VITE_API_BASE_URL` as a build argument pointing at the deployed backend `/api`. |

Set `DATABASE_URL`, `JWT_SECRET`, `YOUTUBE_API_KEY`, and `APP_CORS_ALLOWED_ORIGINS` in the Render dashboard using `.env.example` as the template. For HTTPS deployments set `JWT_REFRESH_COOKIE_SECURE=true` (the `docker` profile default) and list the exact frontend origin in `APP_CORS_ALLOWED_ORIGINS`. On backend start, Flyway applies V1–V9; startup logs should report `now at version v9`.

Verified on 2026-12-24: migrations V1–V8 are recorded successfully in the Layerbase database (`flyway_schema_history` at `v8`, PostgreSQL 19.0). V7 created 6 root auto collections and associated all 6 existing playlist video notes while preserving the `JAVA` collection; V8 created the `whiteboards` table with 9 columns and JSONB `document_data`. The current backend started cleanly with `ddl-auto: validate` and `/actuator/health` returned `UP`. Docker/Testcontainers is unavailable locally, so the Testcontainers migration tests are skipped. V9 is pending deployment to Layerbase and has not yet been applied there.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `YOUTUBE_API_ERROR` on import | Set a valid `YOUTUBE_API_KEY` and enable YouTube Data API v3 in Google Cloud. |
| Backend cannot connect to DB | Make sure Postgres is running and `DATABASE_*` values match `.env`, or run the local H2 profile with `.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"`. |
| Flyway checksum error | Do not edit applied migrations; add a new migration after `V9__...sql`. |
| Frontend API 404 on direct route refresh | Nginx `try_files` fallback to `index.html` is configured in `frontend/nginx.conf`. |
| Docker healthcheck fails | Confirm the backend is listening on 8080 and Postgres/backend containers are healthy via `docker compose ps`. |
| Testcontainers migration test skipped | Docker daemon is not running; the rest of the suite still runs. |

---

## License

This project is provided as-is for demonstration and development purposes.
