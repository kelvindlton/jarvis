-- Phase 8: Check-in System — Supabase Migration
-- Run in Supabase dashboard → SQL Editor

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_checkin_at TIMESTAMPTZ;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS checkin_count INT DEFAULT 0;
