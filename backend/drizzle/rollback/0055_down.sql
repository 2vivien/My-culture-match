-- #349-d — Rollback MANUEL de 0055 (hors journal). Après revert du code ; retirer ensuite l'entrée 0055 de drizzle.__drizzle_migrations.
BEGIN;
DROP INDEX IF EXISTS "agent_conversations_user_linked_idx";
ALTER TABLE "agent_conversations" DROP COLUMN IF EXISTS "linked_conversation_id";
COMMIT;
