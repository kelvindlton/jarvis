-- Phase 4: Signal Pipeline — Supabase Migration
-- Run in Supabase dashboard → SQL Editor

CREATE TABLE IF NOT EXISTS signals (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title               TEXT NOT NULL,
  description         TEXT,
  category            TEXT,
  source              TEXT,
  source_url          TEXT,
  region              TEXT DEFAULT 'Global',
  detected_entities   JSONB DEFAULT '[]'::jsonb,
  industries_impacted TEXT[] DEFAULT '{}',
  skills_impacted     TEXT[] DEFAULT '{}',
  impact_score        FLOAT DEFAULT 0.5,
  novelty_score       FLOAT DEFAULT 0.5,
  submitted_by_user   BOOLEAN DEFAULT false,
  submitting_user_id  UUID,
  content_hash        TEXT UNIQUE,
  created_at          TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS signals_category_idx    ON signals(category);
CREATE INDEX IF NOT EXISTS signals_created_at_idx  ON signals(created_at DESC);
CREATE INDEX IF NOT EXISTS signals_content_hash_idx ON signals(content_hash);
