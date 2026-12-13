-- #347 — Registre des actions Love prises depuis une sélection (idempotence durable).
CREATE TABLE IF NOT EXISTS "love_actions" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "snapshot_id" text NOT NULL REFERENCES "matching_snapshots"("id") ON DELETE CASCADE,
  "candidate_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "action" text NOT NULL,
  "idempotency_key" text NOT NULL,
  "outcome" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "love_actions_action_check" CHECK ("action" IN ('accept', 'pass', 'defer')),
  CONSTRAINT "love_actions_key_length_check" CHECK (char_length("idempotency_key") BETWEEN 8 AND 128)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "love_actions_user_key_uidx" ON "love_actions" ("user_id", "idempotency_key");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "love_actions_user_candidate_decision_uidx" ON "love_actions" ("user_id", "candidate_id") WHERE "action" IN ('accept', 'pass');
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "love_actions_snapshot_idx" ON "love_actions" ("snapshot_id");
