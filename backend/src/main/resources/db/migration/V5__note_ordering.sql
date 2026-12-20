-- V5: playlist-scoped note ordering and canonical playlist ownership alignment.
-- Uses existing source_playlist_id (ON DELETE SET NULL, V3) as the playlist association.
-- Idempotent and preserves existing note content/data.

ALTER TABLE notes ADD COLUMN IF NOT EXISTS position INTEGER;

-- Backfill playlist-scoped positions for notes that belong to a playlist.
-- Order by created_at then id for stable, deterministic legacy ordering.
WITH ranked AS (
    SELECT id,
           ROW_NUMBER() OVER (
               PARTITION BY user_id, source_playlist_id
               ORDER BY created_at ASC, id ASC
           ) - 1 AS pos
    FROM notes
    WHERE source_playlist_id IS NOT NULL
)
UPDATE notes n
SET position = ranked.pos
FROM ranked
WHERE n.id = ranked.id
  AND n.position IS DISTINCT FROM ranked.pos;

-- Ensure video notes are associated with their playlist (safety for any pre-V4 rows).
UPDATE notes n
SET source_playlist_id = v.playlist_id,
    source_type = CASE WHEN n.source_type = 'STANDALONE' THEN 'VIDEO' ELSE n.source_type END,
    source_playlist_title = COALESCE(NULLIF(n.source_playlist_title, ''), p.title),
    source_video_title = COALESCE(NULLIF(n.source_video_title, ''), v.title)
FROM videos v
LEFT JOIN playlists p ON p.id = v.playlist_id
WHERE n.video_id = v.id
  AND (n.source_playlist_id IS NULL OR n.source_playlist_title IS NULL OR n.source_video_title IS NULL);

-- Backfill positions for any notes that gained a playlist association above but still lack position.
WITH ranked AS (
    SELECT id,
           ROW_NUMBER() OVER (
               PARTITION BY user_id, source_playlist_id
               ORDER BY created_at ASC, id ASC
           ) - 1 AS pos
    FROM notes
    WHERE source_playlist_id IS NOT NULL
)
UPDATE notes n
SET position = ranked.pos
FROM ranked
WHERE n.id = ranked.id
  AND n.position IS NULL;

CREATE INDEX IF NOT EXISTS ix_notes_playlist_position
    ON notes (user_id, source_playlist_id, position)
    WHERE source_playlist_id IS NOT NULL;
