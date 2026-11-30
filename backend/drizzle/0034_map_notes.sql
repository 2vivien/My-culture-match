-- Notes éphémères sur la carte (24h), visibles seulement par les compagnons autorisés.
CREATE TABLE IF NOT EXISTS map_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS map_notes_author_idx ON map_notes(user_id);
CREATE INDEX IF NOT EXISTS map_notes_expires_idx ON map_notes(expires_at);
