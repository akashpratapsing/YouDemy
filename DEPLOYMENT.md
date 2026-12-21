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
| `YOUTUBE_API_KEY` | Required for importing new playlists. Existing cached playlists still open without it. |
| `APP_CORS_ALLOWED_ORIGINS` | Comma-separated frontend origin(s), e.g. `https://youdemy-frontend.onrender.com`. |

On the first start, Flyway applies `V1`–`V6` (existing databases at `v5` only apply `V6`). A successful startup log ends with:

```text
Successfully applied ... migration ... now at version v6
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
2. Wait until `/actuator/health` returns `UP` and the Flyway log reports version `v6`.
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

- **2026-12-20:** Flyway migrations V1–V5 applied to the Layerbase database; V6 will apply on the next backend startup.
- **2026-12-20:** all 7 pre-existing video notes were backfilled as `VIDEO` notes with source snapshots.
- Backend tests: 40 run, 0 failures, 2 skipped (Docker-only migration test).
- Frontend typecheck, 30 tests, and production build pass.
- Local Docker runtime and live YouTube import with a real API key remain unchecked; those require Docker/a real key in the target environment.

## 6. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `"/pom.xml": not found` or `"/src": not found` | Set backend Root Directory to `backend` and Dockerfile Path to `Dockerfile`. |
| `FATAL: password authentication failed` | `DATABASE_USERNAME` / `DATABASE_PASSWORD` override credentials embedded in `DATABASE_URL`; remove them or make them match. |
| CORS error in browser | Add the exact frontend origin to `APP_CORS_ALLOWED_ORIGINS` and redeploy the backend. |
| `503 YOUTUBE_API_ERROR` on import | Set a valid `YOUTUBE_API_KEY` with YouTube Data API v3 enabled. |
| Note save returns 409 | Expected stale-write protection; the UI offers a safe reload. |
