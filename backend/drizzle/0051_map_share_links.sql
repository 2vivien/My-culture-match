-- #342 — liens privés de partage de point. Indépendants des map_checkins (aucun snap, aucune audience).
CREATE TABLE IF NOT EXISTS "map_share_links" (
  "id" text PRIMARY KEY,
  "token_hash" text NOT NULL UNIQUE,
  "owner_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "latitude" double precision NOT NULL,
  "longitude" double precision NOT NULL,
  "note" varchar(60),
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
-- L'unicité de token_hash crée déjà un index ; on indexe les filtres de lecture et de purge.
CREATE INDEX IF NOT EXISTS "map_share_links_owner_idx" ON "map_share_links" ("owner_id");
CREATE INDEX IF NOT EXISTS "map_share_links_expires_idx" ON "map_share_links" ("expires_at");
