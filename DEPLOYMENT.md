# Deployment guide

This project is deployed as two Docker-based web services. No credentials are stored in the repository; supply them through the hosting dashboard.

## 1. Backend service (Render)

| Setting | Value |
| --- | --- |
| Type | Web Service |
| Runtime | Docker |
| Root Directory | `backend` |
| Dockerfile Path | `Dockerfile` |
| Health Check Path | `/actuator/health` |
| `SPRING_PROFILES_ACTIVE` | Leave unset (default profile uses PostgreSQL) |

The **Root Directory must be `backend`**. Building from the repository root causes `"/pom.xml": not found` and `"/src": not found`.

Set these environment variables in the dashboard (use `.env.example` as the template):

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | JDBC URL or `postgresql://user:password@host:5432/db?sslmode=require`. If credentials are embedded, either omit `DATABASE_USERNAME` / `DATABASE_PASSWORD` or make them match. URL-encode special characters in an embedded password. |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` | Only needed when credentials are not embedded in `DATABASE_URL`. |
| `JWT_SECRET` | Long random value, at least 32 characters. |
| `JWT_ACCESS_MINUTES` / `JWT_REFRESH_DAYS` | Optional: access JWT lifetime (default `15` minutes) and opaque refresh token lifetime (default `30` days). |
| `JWT_REFRESH_COOKIE_SECURE` | Defaults to `true` in the `docker` profile; set `false` only for local HTTP testing. |
| `YOUTUBE_API_KEY` | Required for importing new playlists. Existing cached playlists still open without it. |
| `APP_CORS_ALLOWED_ORIGINS` | Explicit comma-separated frontend origin(s), e.g. `https://youdemy-frontend.onrender.com`. Never `*`: cookie-authenticated refresh/logout also require an allow-listed `Origin`/`Referer`. |

On startup, Flyway applies `V1`–`V9` (existing databases at `v5`–`v8` apply the remaining migrations). V7 backfills one root note collection per playlist in each user's library and associates their existing unorganized playlist notes with it; V8 creates the independent user-owned `whiteboards` table; V9 creates `refresh_tokens` for rotating refresh sessions. A successful startup log ends with:

```text
Successfully applied ... migration ... now at version v9
```

## 2. Frontend service (Render)

| Setting | Value |
| --- | --- |
| Type | Web Service |
| Runtime | Docker |
| Root Directory | `frontend` |
| Dockerfile Path | `Dockerfile` |
| `VITE_API_BASE_URL` | `https://<your-backend-service>/api` (set at **build time**, because Vite bakes it into the bundle) |

`frontend/nginx.conf` already includes the SPA history fallback, so direct refreshes of `/notes/:noteId` and other client routes work.

## 3. Deploy order

1. Deploy the backend first.
2. Wait until `/actuator/health` returns `UP` and the Flyway log reports version `v9`.
3. Deploy the frontend with `VITE_API_BASE_URL` pointing to that backend.
4. Sign in and open `/notes`; existing video notes appear there with their source labels.

## 4. Verify the independent-notes migration

Against the configured PostgreSQL database:

```sql
SELECT source_type, count(*) FROM notes GROUP BY source_type ORDER BY source_type;
SELECT count(*) FROM notes
WHERE source_type = 'VIDEO' AND source_video_title IS NOT NULL AND title <> '';
```

Legacy notes should appear as `VIDEO` with non-empty titles and source snapshots. Removing a playlist or video detaches a note; it must never delete the row.

## 5. Current verification status

- **2026-12-20:** Flyway migrations V1–V5 applied to the Layerbase database; all 7 pre-existing video notes were backfilled as `VIDEO` notes with source snapshots.
- **2026-12-22:** Flyway `v6` confirmed applied on Layerbase (`note_collections` V6 columns present). V6 and V7 were also executed in a rolled-back dry run: 6 existing user playlists produced 6 auto root collections and all 6 existing playlist video notes were associated with the `Spring Boot Full Course 2026` collection, while the pre-existing `JAVA` collection and its standalone note remained untouched. V7 is committed/pushed in `fc154c7` and will be recorded by Flyway on the next backend startup.
- **2026-12-24:** whiteboard WB-0/WB-1 foundation and dashboard CRUD implemented, locally verified, and committed/pushed in `8b947cb`. Flyway history on Layerbase now reports V1–V8 applied successfully (`v8`, PostgreSQL 19.0): 6 auto root collections, 6 associated playlist video notes, the `JAVA` collection preserved, and the `whiteboards` table with 9 columns including JSONB `document_data`. The current backend started cleanly with `ddl-auto: validate` and `/actuator/health` returned `UP`.
- **2026-12-29:** WB-7 stabilization and final QA completed locally with verdict `READY WITH LIMITATIONS`: 111/111 real-browser Chrome 159 checks passed, 0 product defects found; see `docs/WHITEBOARD_FINAL_QA_REPORT.md`, `docs/WHITEBOARD_V1_RELEASE_CHECKLIST.md`, and `docs/WHITEBOARD_KNOWN_LIMITATIONS.md`. WB-7 test/documentation changes are committed and pushed in `87f7cb0`; no deployment was performed.
- Backend tests: 54 run, 0 failures, 0 errors, 4 skipped (Docker-only migration tests).
- Frontend typecheck, 103 tests across 14 files, and production build pass.
- Local Docker runtime (Testcontainers/Compose), cross-browser parity, and live YouTube import with a real API key remain unchecked; those require Docker, additional browsers, or a real key in the target environment.

## 6. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `"/pom.xml": not found` or `"/src": not found` | Set backend Root Directory to `backend` and Dockerfile Path to `Dockerfile`. |
| `FATAL: password authentication failed` | `DATABASE_USERNAME` / `DATABASE_PASSWORD` override credentials embedded in `DATABASE_URL`; remove them or make them match. |
| CORS error in browser | Add the exact frontend origin to `APP_CORS_ALLOWED_ORIGINS` and redeploy the backend. |
| `503 YOUTUBE_API_ERROR` on import | Set a valid `YOUTUBE_API_KEY` with YouTube Data API v3 enabled. |
| Note save returns 409 | Expected stale-write protection; the UI offers a safe reload. |
