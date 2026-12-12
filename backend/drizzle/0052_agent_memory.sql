-- #346 — Mémoire durable de l'agent conversationnel (conversations, messages, signaux).
-- Tables additives : aucun effet sur l'existant. Rollback manuel : drizzle/rollback/0052_0053_down.sql.
CREATE TABLE IF NOT EXISTS "agent_conversations" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "surface" text NOT NULL CHECK ("surface" IN ('onboarding', 'love', 'messaging')),
  "status" text NOT NULL DEFAULT 'open' CHECK ("status" IN ('open', 'closed')),
  "contract_version" integer NOT NULL DEFAULT 1,
  "title" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  "closed_at" timestamptz
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agent_conversations_user_surface_updated_idx" ON "agent_conversations" ("user_id", "surface", "updated_at" DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_messages" (
  "id" text PRIMARY KEY,
  "conversation_id" text NOT NULL REFERENCES "agent_conversations"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" text NOT NULL CHECK ("role" IN ('user', 'assistant', 'notice')),
  "content" text NOT NULL,
  "channel" text NOT NULL DEFAULT 'text' CHECK ("channel" IN ('text', 'audio_transcript')),
  "client_message_id" text,
  "audio" jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
-- NULL autorisé plusieurs fois (messages serveur) ; un même client_message_id ne passe qu'une fois.
CREATE UNIQUE INDEX IF NOT EXISTS "agent_messages_conversation_client_uidx" ON "agent_messages" ("conversation_id", "client_message_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agent_messages_conversation_created_idx" ON "agent_messages" ("conversation_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agent_messages_user_created_idx" ON "agent_messages" ("user_id", "created_at" DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_signals" (
  "id" text PRIMARY KEY,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "conversation_id" text NOT NULL REFERENCES "agent_conversations"("id") ON DELETE CASCADE,
  "source_message_id" text NOT NULL REFERENCES "agent_messages"("id") ON DELETE CASCADE,
  "feature" text NOT NULL,
  "value" jsonb NOT NULL,
  "provenance" text NOT NULL CHECK ("provenance" IN ('explicit', 'transcript', 'inference')),
  "confidence" numeric(4, 3) NOT NULL CHECK ("confidence" BETWEEN 0 AND 1),
  "status" text NOT NULL DEFAULT 'unconfirmed' CHECK ("status" IN ('unconfirmed', 'confirmed', 'rejected', 'superseded')),
  "schema_version" integer NOT NULL,
  "extractor" jsonb NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "expires_at" timestamptz
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agent_signals_user_feature_created_idx" ON "agent_signals" ("user_id", "feature", "created_at" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agent_signals_conversation_idx" ON "agent_signals" ("conversation_id");
