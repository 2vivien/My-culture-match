-- Instrumentation produit minimale (ANALYTICS_EVENTS / ADR-008). Écrite à la main.
CREATE TABLE IF NOT EXISTS product_events (
  id text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  event text NOT NULL,
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_events_user_idx ON product_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS product_events_event_idx ON product_events(event, created_at);
