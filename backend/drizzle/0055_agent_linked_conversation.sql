-- #349-d — Assistant de messagerie : une conversation agent peut être rattachée à une conversation
-- de la messagerie. Ses tours restent dans agent_messages, jamais dans messages.
ALTER TABLE "agent_conversations" ADD COLUMN IF NOT EXISTS "linked_conversation_id" text REFERENCES "conversations"("id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agent_conversations_user_linked_idx" ON "agent_conversations" ("user_id", "linked_conversation_id") WHERE "linked_conversation_id" IS NOT NULL;
