-- Modération communauté : liens sociaux de la tribu et candidatures modérateur.
ALTER TABLE "tribes" ADD COLUMN IF NOT EXISTS "social_links" jsonb NOT NULL DEFAULT '{}'::jsonb;
