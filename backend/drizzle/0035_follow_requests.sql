-- Follow / Following : demandes d'abonnement, comptes privés et compteurs dénormalisés.
-- La table `follows` existante est étendue (pas de nouvelle table de relations) :
-- les anciennes lignes restent des abonnements ACCEPTED.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_private" boolean NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "followers_count" integer NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "following_count" integer NOT NULL DEFAULT 0;

ALTER TABLE "follows" ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'ACCEPTED';
ALTER TABLE "follows" ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now();

--> statement-breakpoint
UPDATE "users" AS u
SET "followers_count" = (SELECT count(*)::int FROM "follows" f WHERE f."following_id" = u."id"),
    "following_count" = (SELECT count(*)::int FROM "follows" f WHERE f."follower_id" = u."id");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "follows_following_status_idx" ON "follows" ("following_id", "status");
CREATE INDEX IF NOT EXISTS "follows_follower_status_idx" ON "follows" ("follower_id", "status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "dismissed_suggestions" (
  "user_id" text NOT NULL,
  "dismissed_user_id" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "dismissed_user_id"),
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
  FOREIGN KEY ("dismissed_user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'follows_status_check') THEN
    ALTER TABLE "follows" ADD CONSTRAINT "follows_status_check" CHECK ("status" IN ('ACCEPTED', 'PENDING'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'follows_no_self_check') THEN
    ALTER TABLE "follows" ADD CONSTRAINT "follows_no_self_check" CHECK ("follower_id" <> "following_id");
  END IF;
END $$;

-- ── Rollback (à exécuter manuellement si besoin) ──────────────
-- DROP TABLE IF EXISTS "dismissed_suggestions";
-- DROP INDEX IF EXISTS "follows_follower_status_idx";
-- DROP INDEX IF EXISTS "follows_following_status_idx";
-- ALTER TABLE "follows" DROP COLUMN IF EXISTS "updated_at", DROP COLUMN IF EXISTS "status";
-- ALTER TABLE "users" DROP COLUMN IF EXISTS "following_count", DROP COLUMN IF EXISTS "followers_count", DROP COLUMN IF EXISTS "is_private";
