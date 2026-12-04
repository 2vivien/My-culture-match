ALTER TABLE "public"."users"
  ADD COLUMN IF NOT EXISTS "residence_country" text,
  ADD COLUMN IF NOT EXISTS "residence_region" text,
  ADD COLUMN IF NOT EXISTS "residence_city" text,
  ADD COLUMN IF NOT EXISTS "residence_source" text,
  ADD COLUMN IF NOT EXISTS "residence_detected_at" timestamp with time zone;
