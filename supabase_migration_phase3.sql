-- Phase 3: Full Professional Portrait — Supabase Migration
-- Run this in your Supabase dashboard → SQL Editor

-- Layer 4: Interest Graph
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS interests_graph JSONB DEFAULT '[]'::jsonb;

-- Layer 6: Situational Awareness
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS current_challenges TEXT[] DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS recent_activity TEXT DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS learning_activity JSONB DEFAULT '[]'::jsonb;

-- Layer 7: Behavioral History
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS engagement_history JSONB DEFAULT '{}'::jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS action_history JSONB DEFAULT '{"taken":[],"deferred":[],"declined":[]}'::jsonb;

-- Layer 8: Pattern Memory
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS detected_patterns JSONB DEFAULT '[]'::jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pattern_summaries JSONB DEFAULT '[]'::jsonb;

-- Portrait metadata
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS portrait_version INT DEFAULT 1;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS portrait_updated_at TIMESTAMPTZ DEFAULT now();
