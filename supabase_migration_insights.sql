-- Phase 5: Advisory Engine — Supabase Migration
-- Run in Supabase dashboard → SQL Editor

CREATE TABLE IF NOT EXISTS insights (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  generated_at        TIMESTAMPTZ DEFAULT now(),
  signal_id           UUID REFERENCES signals(id),        -- null for strategic/pattern
  portrait_version    INT DEFAULT 1,
  signal_summary      TEXT,
  interpretation      TEXT,
  personal_relevance  TEXT,
  recommended_action  TEXT,
  supporting_sources  JSONB DEFAULT '[]'::jsonb,
  reasoning_chain     TEXT,
  insight_type        TEXT DEFAULT 'opportunity',          -- opportunity|skill|threat|directional
  intelligence_type   TEXT DEFAULT 'signal',               -- signal|pattern|strategic
  priority            TEXT DEFAULT 'medium',               -- critical|high|medium|low
  confidence_score    FLOAT DEFAULT 0.5,
  delivery_format     TEXT DEFAULT 'proactive_brief',      -- proactive_brief|conversational|weekly_report
  status              TEXT DEFAULT 'unread',               -- unread|read|saved|dismissed
  relevance_feedback  TEXT,                                -- null|relevant|not_relevant|very_valuable
  action_status       TEXT,                                -- null|taken|remind_later|not_interested
  opened_at           TIMESTAMPTZ,
  saved_at            TIMESTAMPTZ,
  feedback_at         TIMESTAMPTZ,
  action_updated_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS insights_user_id_idx      ON insights(user_id);
CREATE INDEX IF NOT EXISTS insights_generated_at_idx ON insights(generated_at DESC);
CREATE INDEX IF NOT EXISTS insights_status_idx       ON insights(status);

-- RLS
ALTER TABLE insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own insights"
ON insights FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can update own insights"
ON insights FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own insights"
ON insights FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
