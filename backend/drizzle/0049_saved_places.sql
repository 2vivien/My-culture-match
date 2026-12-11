-- Favoris de lieux : indépendants de la zone actuellement chargée sur la carte.
CREATE TABLE IF NOT EXISTS "saved_places" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "place_id" text NOT NULL REFERENCES "cultural_places"("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("user_id", "place_id")
);
CREATE INDEX IF NOT EXISTS "saved_places_user_idx" ON "saved_places" ("user_id", "created_at" DESC);
