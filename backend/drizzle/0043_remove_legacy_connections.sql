-- Follow / Following est désormais la seule source de vérité sociale.
-- Aucune donnée à migrer : l'ancien système Connections est supprimé.
DROP TABLE IF EXISTS "public"."connections";

ALTER TABLE "public"."users"
  DROP COLUMN IF EXISTS "interested_count",
  DROP COLUMN IF EXISTS "companions_count";

DROP TYPE IF EXISTS "public"."connection_status";
