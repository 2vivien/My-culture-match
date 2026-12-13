ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "autoplay_videos" boolean DEFAULT true NOT NULL;
