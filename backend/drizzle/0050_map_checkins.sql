-- Présence éphémère volontaire sur la carte : une seule ligne active par utilisateur.
CREATE TABLE IF NOT EXISTS "map_checkins" (
  "user_id" text PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "latitude" double precision NOT NULL,
  "longitude" double precision NOT NULL,
  "note" varchar(60),
  "visibility" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "map_checkins_expires_idx" ON "map_checkins" ("expires_at");
-- L'index partiel du contrat (`expires_at > now()`) est refusé par PostgreSQL (42P17 :
-- now() n'est pas IMMUTABLE). On indexe donc les seules visibilités non « none » avec un
-- prédicat immuable ; l'expiration reste filtrée en SQL à chaque lecture, jamais par la purge.
CREATE INDEX IF NOT EXISTS "map_checkins_location_idx" ON "map_checkins" ("latitude", "longitude") WHERE "visibility" <> 'none';
