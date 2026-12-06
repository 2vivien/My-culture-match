-- Geo Nearby indexes — journalized version of people-nearby-hardening.sql (without obsolete connections indexes)
-- Original hardening script contained 5 indexes, but 2 targeted the dropped  + "connections" +  table (removed in 0043).
-- This migration journalizes only the 3 still-relevant indexes.
CREATE INDEX IF NOT EXISTS users_latitude_longitude_idx
  ON users(latitude, longitude)
  WHERE location_sharing_enabled = TRUE AND latitude IS NOT NULL AND longitude IS NOT NULL;

CREATE INDEX IF NOT EXISTS users_location_updated_idx
  ON users(location_updated_at DESC)
  WHERE location_sharing_enabled = TRUE;

CREATE INDEX IF NOT EXISTS blocks_blocked_lookup_idx
  ON blocks(blocked_id, blocker_id);
