-- V7: one stable, user-owned root note collection per imported playlist.
-- Linkage is per (user_id, playlist_id) because playlist metadata is shared while
-- collections belong to individual users. Existing notes/collections are never
-- deleted; backfill only assigns unorganized playlist notes and preserves all
-- other note columns (id, content, timestamps, version, source links, position).

ALTER TABLE note_collections
    ADD COLUMN IF NOT EXISTS playlist_id UUID REFERENCES playlists (id) ON DELETE SET NULL;

ALTER TABLE note_collections
    ADD COLUMN IF NOT EXISTS name_customized BOOLEAN NOT NULL DEFAULT false;

-- A playlist can have at most one auto-associated collection per user.
-- ON DELETE SET NULL keeps the collection (and its notes/children) if a shared
-- playlist row is ever deleted outside the application.
CREATE UNIQUE INDEX IF NOT EXISTS uk_note_collections_user_playlist
    ON note_collections (user_id, playlist_id)
    WHERE playlist_id IS NOT NULL;

-- Backfill one root collection for each existing playlist in a user's library.
-- Root sibling names are unique case-insensitively (V6), so collisions with
-- pre-existing collections get a deterministic numeric suffix.
DO $$
DECLARE
    association record;
    desired_name varchar(255);
    candidate varchar(255);
    suffix varchar(32);
    attempt integer;
BEGIN
    FOR association IN
        SELECT up.user_id, up.playlist_id, p.title
        FROM user_playlists up
        JOIN playlists p ON p.id = up.playlist_id
        ORDER BY up.created_at, up.user_id, up.playlist_id
    LOOP
        IF EXISTS (
            SELECT 1 FROM note_collections
            WHERE user_id = association.user_id
              AND playlist_id = association.playlist_id
        ) THEN
            CONTINUE;
        END IF;

        desired_name := btrim(left(coalesce(nullif(btrim(association.title), ''), 'Untitled playlist'), 255));
        candidate := desired_name;
        attempt := 2;
        WHILE EXISTS (
            SELECT 1 FROM note_collections
            WHERE user_id = association.user_id
              AND parent_id IS NULL
              AND lower(btrim(name)) = lower(candidate)
        ) LOOP
            suffix := ' (' || attempt || ')';
            candidate := btrim(left(desired_name, 255 - char_length(suffix))) || suffix;
            attempt := attempt + 1;
        END LOOP;

        INSERT INTO note_collections (id, user_id, parent_id, playlist_id, name, name_customized, created_at, updated_at)
        VALUES (gen_random_uuid(), association.user_id, NULL, association.playlist_id, candidate, false, now(), now());
    END LOOP;
END $$;

-- Associate existing unorganized playlist notes with their playlist's collection.
-- Notes already placed in a collection and notes from other playlists/users are untouched.
UPDATE notes n
SET collection_id = c.id
FROM note_collections c
WHERE c.playlist_id IS NOT NULL
  AND c.user_id = n.user_id
  AND n.collection_id IS NULL
  AND EXISTS (
      SELECT 1 FROM user_playlists up
      WHERE up.user_id = n.user_id AND up.playlist_id = c.playlist_id
  )
  AND (
      n.source_playlist_id = c.playlist_id
      OR EXISTS (
          SELECT 1 FROM videos v
          WHERE v.id = n.video_id AND v.playlist_id = c.playlist_id
      )
  );
