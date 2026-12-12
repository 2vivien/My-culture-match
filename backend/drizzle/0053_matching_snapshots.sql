-- #346 — Snapshots exacts du moteur Love et journal de feedback rattaché aux snapshots.
-- Tables additives. Rollback manuel : drizzle/rollback/0052_0053_down.sql.
CREATE TABLE IF NOT EXISTS "matching_snapshots" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "conversation_id" text REFERENCES "agent_conversations"("id") ON DELETE SET NULL,
  "source" text NOT NULL CHECK ("source" IN ('conversation', 'text_search')),
  "status" text NOT NULL CHECK ("status" IN ('proposed', 'running', 'executed', 'failed', 'expired')),
  "criteria" jsonb NOT NULL,
  "criteria_hash" text NOT NULL,
  "engine_params" jsonb,
  "algorithm_version" text,
  "policy_version" text,
  "result_count" integer CHECK ("result_count" IS NULL OR "result_count" >= 0),
  "error_code" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "executed_at" timestamptz,
  "expires_at" timestamptz NOT NULL,
  -- Un snapshot exécuté porte toujours sa version de moteur et son nombre de résultats (0 compris).
  CONSTRAINT "matching_snapshots_executed_complete" CHECK (
    "status" <> 'executed' OR ("algorithm_version" IS NOT NULL AND "result_count" IS NOT NULL AND "executed_at" IS NOT NULL)
  )
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "matching_snapshots_user_created_idx" ON "matching_snapshots" ("user_id", "created_at" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "matching_snapshots_conversation_created_idx" ON "matching_snapshots" ("conversation_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "matching_snapshots_status_expires_idx" ON "matching_snapshots" ("status", "expires_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "matching_snapshot_items" (
  "snapshot_id" text NOT NULL REFERENCES "matching_snapshots"("id") ON DELETE CASCADE,
  "rank" integer NOT NULL CHECK ("rank" >= 1),
  "candidate_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "score_raw" numeric(8, 5),
  "score_display" integer,
  "confidence" numeric(6, 5),
  "reasons" jsonb NOT NULL,
  "breakdown" jsonb,
  "unavailable" jsonb,
  PRIMARY KEY ("snapshot_id", "rank")
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "matching_snapshot_items_snapshot_candidate_uidx" ON "matching_snapshot_items" ("snapshot_id", "candidate_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "matching_snapshot_items_candidate_idx" ON "matching_snapshot_items" ("candidate_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "matching_feedback_events" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "snapshot_id" text NOT NULL REFERENCES "matching_snapshots"("id") ON DELETE CASCADE,
  "candidate_id" text REFERENCES "users"("id") ON DELETE CASCADE,
  "rank" integer,
  "event" text NOT NULL CHECK ("event" IN ('ui_rendered', 'seen', 'profile_open', 'accept', 'pass', 'defer', 'request_sent', 'matched', 'expired', 'block', 'report')),
  "source" text NOT NULL CHECK ("source" IN ('ui', 'voice', 'system')),
  "reported_by" text NOT NULL CHECK ("reported_by" IN ('client', 'server')),
  "idempotency_key" text NOT NULL,
  "algorithm_version" text,
  "client_ts" timestamptz,
  "recorded_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "matching_feedback_events_user_key_uidx" ON "matching_feedback_events" ("user_id", "idempotency_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "matching_feedback_events_snapshot_idx" ON "matching_feedback_events" ("snapshot_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "matching_feedback_events_event_recorded_idx" ON "matching_feedback_events" ("event", "recorded_at" DESC);
