-- Recommandation communauté (ADR-007). Écrite à la main : les snapshots Drizzle s'arrêtent à 0010.
CREATE TABLE IF NOT EXISTS community_quality_daily (
  tribe_id text PRIMARY KEY REFERENCES tribes(id) ON DELETE CASCADE,
  computed_at timestamptz NOT NULL DEFAULT now(),
  window_start timestamptz NOT NULL,
  member_count_snap integer NOT NULL DEFAULT 0,
  age_days integer NOT NULL DEFAULT 0,
  actifs integer NOT NULL DEFAULT 0,
  posts_30d integer NOT NULL DEFAULT 0,
  posts_per_active real NOT NULL DEFAULT 0,
  reports_30d_weighted real NOT NULL DEFAULT 0,
  reports_per_100 real NOT NULL DEFAULT 0,
  retained_90 real NOT NULL DEFAULT 0,
  hhi_authors real NOT NULL DEFAULT 0,
  meaningful_comments real NOT NULL DEFAULT 0.5,
  rules_count integer NOT NULL DEFAULT 0,
  mods_count integer NOT NULL DEFAULT 0,
  resolved_90 real NOT NULL DEFAULT 1,
  q_saine real NOT NULL DEFAULT 0,
  q_report real NOT NULL DEFAULT 0,
  q_retention real NOT NULL DEFAULT 0,
  q_diversity real NOT NULL DEFAULT 0,
  q_discussion real NOT NULL DEFAULT 0,
  q_moderation real NOT NULL DEFAULT 0,
  q_seniority real NOT NULL DEFAULT 0,
  q_active_rate real NOT NULL DEFAULT 0,
  q_raw real NOT NULL DEFAULT 0,
  quality real NOT NULL DEFAULT 0.5,
  langues_actives jsonb NOT NULL DEFAULT '[]'::jsonb,
  culture_codes jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX IF NOT EXISTS community_quality_computed_idx ON community_quality_daily(computed_at);

CREATE TABLE IF NOT EXISTS tribe_feedback (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tribe_id text NOT NULL REFERENCES tribes(id) ON DELETE CASCADE,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tribe_id)
);
CREATE INDEX IF NOT EXISTS tribe_feedback_user_idx ON tribe_feedback(user_id);
