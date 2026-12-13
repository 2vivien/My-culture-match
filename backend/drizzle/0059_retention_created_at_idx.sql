-- #369 : les purges de rétention filtrent created_at seul ; les index existants
-- commencent par user_id/event_type et ne servent pas le prédicat. abuse_events a déjà l'index.
CREATE INDEX IF NOT EXISTS love_events_created_idx ON love_events (created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS product_events_created_idx ON product_events (created_at);
