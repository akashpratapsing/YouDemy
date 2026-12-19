-- Independent notes: allow standalone notes, preserve notes when source is deleted,
-- and add metadata for the centralized Notes UI.
ALTER TABLE notes ALTER COLUMN video_id DROP NOT NULL;

ALTER TABLE notes ADD COLUMN IF NOT EXISTS title VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE notes ADD COLUMN IF NOT EXISTS source_type VARCHAR(20) NOT NULL DEFAULT 'VIDEO';
ALTER TABLE notes ADD COLUMN IF NOT EXISTS source_playlist_id UUID;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS source_playlist_title VARCHAR(512);
ALTER TABLE notes ADD COLUMN IF NOT EXISTS source_video_title VARCHAR(512);
ALTER TABLE notes ADD COLUMN IF NOT EXISTS content_format VARCHAR(20) NOT NULL DEFAULT 'HTML';

DO $$
DECLARE c text;
BEGIN
    SELECT con.conname INTO c
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_class ref ON ref.oid = con.confrelid
    WHERE rel.relname = 'notes' AND con.contype = 'f' AND ref.relname = 'videos'
    LIMIT 1;
    IF c IS NOT NULL THEN
        EXECUTE format('ALTER TABLE notes DROP CONSTRAINT %I', c);
    END IF;
END $$;

ALTER TABLE notes
    ADD CONSTRAINT fk_notes_video FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE SET NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_notes_source_playlist'
    ) THEN
        ALTER TABLE notes
            ADD CONSTRAINT fk_notes_source_playlist
            FOREIGN KEY (source_playlist_id) REFERENCES playlists(id) ON DELETE SET NULL;
    END IF;
END $$;

ALTER TABLE notes DROP CONSTRAINT IF EXISTS uk_notes_user_video;

-- Backfill existing video notes with source snapshots.
UPDATE notes n
SET source_type = 'VIDEO',
    source_playlist_id = v.playlist_id,
    source_video_title = v.title,
    source_playlist_title = p.title,
    title = COALESCE(NULLIF(n.title, ''), LEFT(v.title, 255), 'Untitled note'),
    content_format = COALESCE(NULLIF(n.content_format, ''), 'HTML')
FROM videos v
JOIN playlists p ON p.id = v.playlist_id
WHERE n.video_id = v.id;

-- Notes whose video row no longer exists become standalone but keep content.
UPDATE notes
SET source_type = 'STANDALONE',
    video_id = NULL,
    title = COALESCE(NULLIF(title, ''), 'Untitled note')
WHERE source_type = 'VIDEO' AND (video_id IS NULL OR source_video_title IS NULL);

CREATE UNIQUE INDEX IF NOT EXISTS uk_notes_user_active_video
    ON notes (user_id, video_id)
    WHERE video_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_notes_user_updated ON notes (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS ix_notes_user_source_type ON notes (user_id, source_type, updated_at DESC);
