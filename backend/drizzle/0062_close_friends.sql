CREATE TABLE "close_friends" ("owner_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "member_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE, "created_at" timestamp with time zone NOT NULL DEFAULT now(), CONSTRAINT "close_friends_pkey" PRIMARY KEY ("owner_id","member_id"), CONSTRAINT "close_friends_no_self" CHECK ("owner_id" <> "member_id"));
--> statement-breakpoint
CREATE INDEX "idx_close_friends_member" ON "close_friends" ("member_id");
--> statement-breakpoint
INSERT INTO "close_friends" ("owner_id", "member_id", "created_at") SELECT "owner_id", "member_id", "created_at" FROM "location_audience" WHERE "owner_id" <> "member_id" ON CONFLICT DO NOTHING;
