-- #347 — Rollback MANUEL de 0054 (hors journal). Après revert du code ; retirer ensuite l'entrée 0054 de drizzle.__drizzle_migrations.
BEGIN;
DROP TABLE IF EXISTS "love_actions";
COMMIT;
