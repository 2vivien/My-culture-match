-- #350-c — Rollback MANUEL de 0056 (hors journal). Après revert du code ; retirer ensuite l'entrée 0056 de drizzle.__drizzle_migrations.
BEGIN;
DROP VIEW IF EXISTS "love_rank_funnel_daily_v";
DROP VIEW IF EXISTS "love_searches_daily_v";
COMMIT;
