-- #346 — Rollback MANUEL des migrations 0052 et 0053 (hors journal Drizzle, jamais exécuté automatiquement).
-- À n'utiliser qu'après revert du code : supprime définitivement conversations agent, signaux, snapshots et feedbacks.
-- Ensuite, retirer à la main les entrées 0052 et 0053 de la table drizzle.__drizzle_migrations.
BEGIN;
DROP TABLE IF EXISTS "matching_feedback_events";
DROP TABLE IF EXISTS "matching_snapshot_items";
DROP TABLE IF EXISTS "matching_snapshots";
DROP TABLE IF EXISTS "agent_signals";
DROP TABLE IF EXISTS "agent_messages";
DROP TABLE IF EXISTS "agent_conversations";
COMMIT;
