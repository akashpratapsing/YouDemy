-- V6: user-owned hierarchical note collections.
-- Collections are an organizational layer only. They do not replace note source
-- metadata (source_type / source_playlist_id / video_id) or playlist ordering.
--
-- Existing notes deliberately remain unorganized (collection_id = NULL). No data
-- is rewritten. Deleting a collection unassigns its own notes and reparents its
-- direct children; notes and child collections are never silently deleted.

CREATE TABLE IF NOT EXISTS note_collections (
    id         UUID PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    parent_id  UUID REFERENCES note_collections (id) ON DELETE SET NULL,
    name       VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT ck_note_collections_name_nonblank CHECK (char_length(btrim(name)) > 0),
    CONSTRAINT ck_note_collections_not_self CHECK (parent_id IS DISTINCT FROM id)
);

-- Sibling names are unique per user, case-insensitive, for both root and child levels.
CREATE UNIQUE INDEX IF NOT EXISTS uk_note_collections_root_name
    ON note_collections (user_id, lower(btrim(name)))
    WHERE parent_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uk_note_collections_child_name
    ON note_collections (user_id, parent_id, lower(btrim(name)))
    WHERE parent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_note_collections_user_parent
    ON note_collections (user_id, parent_id, created_at DESC, lower(name));

-- Guard against cycles if a collection is moved directly in SQL. The service
-- performs the same validation before every API move.
CREATE OR REPLACE FUNCTION youdemy_prevent_note_collection_cycle()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.parent_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.parent_id = NEW.id THEN
        RAISE EXCEPTION 'A note collection cannot be its own parent'
            USING ERRCODE = '23514';
    END IF;

    IF TG_OP = 'UPDATE' AND NEW.parent_id IS DISTINCT FROM OLD.parent_id THEN
        IF EXISTS (
            WITH RECURSIVE descendants(id) AS (
                SELECT id
                FROM note_collections
                WHERE id = NEW.id
                UNION ALL
                SELECT child.id
                FROM note_collections child
                JOIN descendants d ON child.parent_id = d.id
            )
            SELECT 1 FROM descendants WHERE id = NEW.parent_id
        ) THEN
            RAISE EXCEPTION 'Moving this note collection would create a cycle'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_note_collections_prevent_cycle ON note_collections;

CREATE TRIGGER trg_note_collections_prevent_cycle
    BEFORE INSERT OR UPDATE OF parent_id ON note_collections
    FOR EACH ROW
    EXECUTE FUNCTION youdemy_prevent_note_collection_cycle();

ALTER TABLE notes ADD COLUMN IF NOT EXISTS collection_id UUID;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'notes'::regclass
          AND conname = 'fk_notes_collection'
    ) THEN
        ALTER TABLE notes
            ADD CONSTRAINT fk_notes_collection
            FOREIGN KEY (collection_id) REFERENCES note_collections (id)
            ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_notes_user_collection_updated
    ON notes (user_id, collection_id, updated_at DESC)
    WHERE collection_id IS NOT NULL;
