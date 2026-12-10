-- Situation amoureuse : détails facultatifs et visibilité dédiée.
ALTER TABLE "public"."users"
  ADD COLUMN IF NOT EXISTS "situation_details" jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE "public"."consent_settings"
  ADD COLUMN IF NOT EXISTS "relationship_status_visibility" text NOT NULL DEFAULT 'everyone';
