-- Playlist-level notes: extend the existing notes rows with playlist semantics.
-- Idempotent: every UPDATE is guarded and indexes use IF NOT EXISTS.

-- Ensure video notes retain their parent playlist and historical titles.
UPDATE notes n
SET source_playlist_id = COALESCE(n.source_playlist_id, v.playlist_id),
    source_playlist_title = COALESCE(NULLIF(n.source_playlist_title, ''), p.title),
    source_video_title = COALESCE(NULLIF(n.source_video_title, ''), v.title),
    source_type = 'VIDEO'
FROM videos v
LEFT JOIN playlists p ON p.id = v.playlist_id
WHERE n.video_id = v.id
  AND (n.source_playlist_id IS NULL
       OR n.source_playlist_title IS NULL
       OR n.source_video_title IS NULL
       OR n.source_type IS DISTINCT FROM 'VIDEO');

-- A video note whose video was deleted becomes a playlist note when the parent playlist survives.
UPDATE notes
SET source_type = 'PLAYLIST',
    video_id = NULL,
    title = CASE
        WHEN NULLIF(title, '') IS NOT NULL THEN title
        ELSE LEFT(COALESCE(source_playlist_title, 'Untitled note'), 255)
    END
WHERE source_type = 'VIDEO'
  AND video_id IS NULL
  AND source_playlist_id IS NOT NULL;

-- Give any remaining untitled note a readable title from its historical metadata.
UPDATE notes
SET title = LEFT(COALESCE(NULLIF(source_video_title, ''), NULLIF(source_playlist_title, ''), 'Untitled note'), 255)
WHERE NULLIF(title, '') IS NULL;

-- Fast playlist-scoped note lookup. Multiple notes per playlist are allowed.
CREATE INDEX IF NOT EXISTS ix_notes_user_playlist
    ON notes (user_id, source_playlist_id, updated_at DESC)
    WHERE source_playlist_id IS NOT NULL;
