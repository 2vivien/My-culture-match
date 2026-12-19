ALTER TABLE "map_checkins" ADD COLUMN "note_expires_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "map_checkins" ALTER COLUMN "note" TYPE varchar(100);
