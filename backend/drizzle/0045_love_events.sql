CREATE TABLE IF NOT EXISTS "love_events" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "candidate_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "event_type" text NOT NULL,
  "rank" integer,
  "score_raw" numeric(6,5),
  "confidence" numeric(6,5),
  "policy_version" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "love_events_user_created_idx" ON "love_events" ("user_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "love_events_type_created_idx" ON "love_events" ("event_type", "created_at" DESC);
