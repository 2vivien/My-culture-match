-- Community V2 : sondages persistés sur les publications (un sondage par post).
CREATE TABLE IF NOT EXISTS post_polls (
  id         TEXT PRIMARY KEY,
  post_id    TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  question   TEXT NOT NULL,
  options    JSONB NOT NULL DEFAULT '[]'::jsonb,
  closes_at  TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS post_polls_post_idx ON post_polls(post_id);
--> statement-breakpoint
-- Un seul vote par utilisateur et par sondage (remplacement de l'option autorisé).
CREATE TABLE IF NOT EXISTS post_poll_votes (
  id           TEXT PRIMARY KEY,
  poll_id      TEXT NOT NULL REFERENCES post_polls(id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL CHECK (option_index >= 0),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS post_poll_votes_poll_user_idx ON post_poll_votes(poll_id, user_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS post_poll_votes_poll_idx ON post_poll_votes(poll_id);
