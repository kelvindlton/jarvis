import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { analyzeOnboarding } from '../services/onboardingAnalysis';

const UserProfileContext = createContext(null);

const EMPTY_PROFILE = {
  // Layer 1 — Professional Identity
  name:               '',
  role:               '',
  industry:           '',
  experience_level:   '',   // 'junior' | 'mid' | 'senior' | 'lead' | 'executive'
  employment_type:    '',   // mirrors 'context' field — kept for Layer 1 clarity

  // Layer 2 — Skills & Tools
  skills:             [],

  // Layer 3 — Goals
  goals:              [],

  // Layer 4 — Interests (seeded in onboarding; weighted over time)
  interests:          [],
  interests_graph:    [],   // [{topic, weight, last_updated}]

  // Layer 5 — Work Context
  context:            '',   // 'Full-Time Employee' | 'Freelancer / Consultant' | 'Founder / Owner'
  company:            '',
  region:             '',

  // Layer 6 — Situational Awareness (updated via check-ins)
  current_challenges: [],
  recent_activity:    '',
  learning_activity:  [],   // [{topic, source, date}]

  // Layer 7 — Behavioral History (updated from insight interactions)
  engagement_history: {},   // {by_topic: {}, by_insight_type: {}, by_intelligence_type: {}}
  action_history:     { taken: [], deferred: [], declined: [] },

  // Layer 8 — Pattern Memory (generated after 60+ days)
  detected_patterns:  [],   // [{pattern, confidence, first_seen, last_seen}]
  pattern_summaries:  [],   // [{text, generated_at}]

  // Metadata
  portrait_version:     1,
  portrait_updated_at:  null,
};

// Fields read from the DB row and mapped into profile state
const DB_FIELDS = [
  'name', 'role', 'industry', 'experience_level', 'employment_type',
  'skills', 'goals',
  'interests', 'interests_graph',
  'context', 'company', 'region',
  'current_challenges', 'recent_activity', 'learning_activity',
  'engagement_history', 'action_history',
  'detected_patterns', 'pattern_summaries',
  'portrait_version', 'portrait_updated_at',
];

// Fields written back to Supabase on updateProfile()
const UPSERT_FIELDS = [...DB_FIELDS];

export function UserProfileProvider({ children }) {
  const { user } = useAuth();
  const [profile,   setProfile]   = useState(EMPTY_PROFILE);
  const [aiProfile, setAiProfile] = useState(null);
  const [loading,   setLoading]   = useState(true);
  const analysisStartedRef        = useRef(false);

  // Mirror of `profile` for stable callbacks — lets updateProfile/boostInterest/etc.
  // read the latest profile without listing `profile` in their deps (which would
  // recreate them every change and churn the context value → re-render storm).
  const profileRef = useRef(profile);
  useEffect(() => { profileRef.current = profile; }, [profile]);

  // ── Load profile + aiProfile from Supabase ──────────────────────────────────
  useEffect(() => {
    if (!user) {
      setProfile(EMPTY_PROFILE);
      setAiProfile(null);
      setLoading(false);
      analysisStartedRef.current = false;
      return;
    }

    setLoading(true);
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data, error }) => {
        if (data && !error) {
          const p = buildProfileFromRow(data, user);
          setProfile(p);

          if (data.ai_profile) {
            setAiProfile(data.ai_profile);
          } else if (!analysisStartedRef.current && (p.industry || p.role || p.name)) {
            analysisStartedRef.current = true;
            analyzeOnboarding(p).then(analysis => {
              if (analysis) {
                setAiProfile(analysis);
                supabase.from('profiles').upsert({ id: user.id, ai_profile: analysis });
              }
            });
          }
        } else {
          setProfile(prev => ({
            ...prev,
            name: user.user_metadata?.name || '',
          }));
        }
      })
      .finally(() => setLoading(false));
  }, [user]);

  // ── Merge partial updates → state + Supabase ────────────────────────────────
  const updateProfile = useCallback(async (updates) => {
    if (!user) return;

    const current = profileRef.current;
    const merged = {
      ...current,
      ...updates,
      portrait_version:    (current.portrait_version || 1) + 1,
      portrait_updated_at: new Date().toISOString(),
    };
    setProfile(merged);

    const row = { id: user.id };
    for (const field of UPSERT_FIELDS) row[field] = merged[field];

    const { error } = await supabase.from('profiles').upsert(row);
    return error;
  }, [user]);

  // ── Persist a freshly computed aiProfile ────────────────────────────────────
  const saveAiProfile = useCallback(async (analysis) => {
    setAiProfile(analysis);
    if (user && analysis) {
      await supabase.from('profiles').upsert({ id: user.id, ai_profile: analysis });
    }
  }, [user]);

  // ── Boost an interest topic weight (called when user engages with content) ──
  const boostInterest = useCallback(async (topic, delta = 1) => {
    if (!topic) return;
    const graph = profileRef.current.interests_graph || [];
    const existing = graph.find(t => t.topic === topic);
    const updated = existing
      ? graph.map(t => t.topic === topic
          ? { ...t, weight: Math.min(10, t.weight + delta), last_updated: new Date().toISOString() }
          : t)
      : [...graph, { topic, weight: delta, last_updated: new Date().toISOString() }];

    await updateProfile({ interests_graph: updated });
  }, [updateProfile]);

  // ── Record a behavioral engagement event ───────────────────────────────────
  const recordEngagement = useCallback(async ({ topic, insight_type, intelligence_type }) => {
    const h = { ...(profileRef.current.engagement_history || {}) };

    if (topic) {
      h.by_topic = h.by_topic || {};
      h.by_topic[topic] = (h.by_topic[topic] || 0) + 1;
    }
    if (insight_type) {
      h.by_insight_type = h.by_insight_type || {};
      h.by_insight_type[insight_type] = (h.by_insight_type[insight_type] || 0) + 1;
    }
    if (intelligence_type) {
      h.by_intelligence_type = h.by_intelligence_type || {};
      h.by_intelligence_type[intelligence_type] = (h.by_intelligence_type[intelligence_type] || 0) + 1;
    }

    await updateProfile({ engagement_history: h });
  }, [updateProfile]);

  // ── Record an action taken on an insight ───────────────────────────────────
  const recordAction = useCallback(async (insightId, status) => {
    const h = { ...(profileRef.current.action_history || { taken: [], deferred: [], declined: [] }) };

    if (status === 'taken')    h.taken    = [...(h.taken    || []), insightId];
    if (status === 'deferred') h.deferred = [...(h.deferred || []), insightId];
    if (status === 'declined') h.declined = [...(h.declined || []), insightId];

    await updateProfile({ action_history: h });
  }, [updateProfile]);

  // Memoized so the value identity changes only when real state changes —
  // not on every render — preventing the consumer re-render/refetch storm.
  const value = useMemo(() => ({
    profile,
    aiProfile,
    loading,
    updateProfile,
    saveAiProfile,
    boostInterest,
    recordEngagement,
    recordAction,
  }), [profile, aiProfile, loading, updateProfile, saveAiProfile, boostInterest, recordEngagement, recordAction]);

  return (
    <UserProfileContext.Provider value={value}>
      {children}
    </UserProfileContext.Provider>
  );
}

export function useUserProfile() {
  const ctx = useContext(UserProfileContext);
  if (!ctx) throw new Error('useUserProfile must be used inside UserProfileProvider');
  return ctx;
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function buildProfileFromRow(data, user) {
  return {
    name:               data.name               || user.user_metadata?.name || '',
    role:               data.role               || '',
    industry:           data.industry           || '',
    experience_level:   data.experience_level   || '',
    employment_type:    data.employment_type     || '',
    skills:             data.skills             || [],
    goals:              data.goals              || [],
    interests:          data.interests          || [],
    interests_graph:    data.interests_graph    || [],
    context:            data.context            || '',
    company:            data.company            || '',
    region:             data.region             || '',
    current_challenges: data.current_challenges || [],
    recent_activity:    data.recent_activity    || '',
    learning_activity:  data.learning_activity  || [],
    engagement_history: data.engagement_history || {},
    action_history:     data.action_history     || { taken: [], deferred: [], declined: [] },
    detected_patterns:  data.detected_patterns  || [],
    pattern_summaries:  data.pattern_summaries  || [],
    portrait_version:   data.portrait_version   || 1,
    portrait_updated_at: data.portrait_updated_at || null,
  };
}
