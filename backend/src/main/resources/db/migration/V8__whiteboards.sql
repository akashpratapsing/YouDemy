-- V8: independent whiteboards module.
-- Whiteboards belong directly to users and have no foreign keys to playlists,
-- videos, notes, or note_collections.

CREATE TABLE IF NOT EXISTS whiteboards (
    id            UUID PRIMARY KEY,
    user_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title         VARCHAR(255) NOT NULL,
    document_data JSONB NOT NULL DEFAULT '{"schemaVersion":1,"elements":[],"appState":{},"files":{}}'::jsonb,
    thumbnail_url TEXT,
    is_favorite   BOOLEAN NOT NULL DEFAULT false,
    version       BIGINT NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT ck_whiteboards_title_nonblank CHECK (char_length(btrim(title)) > 0)
);

CREATE INDEX IF NOT EXISTS ix_whiteboards_user_updated
    ON whiteboards (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS ix_whiteboards_user_created
    ON whiteboards (user_id, created_at DESC);
