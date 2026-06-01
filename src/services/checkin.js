/**
 * Check-in Service — Phase 8
 *
 * Determines when a check-in is due, generates targeted questions based on
 * portrait gaps, processes user responses, and updates the portrait.
 *
 * Cadence (PRD §20.5 + Decision 012):
 *   - First check-in: 48 hours after onboarding
 *   - Week 1: every 48 hours (accelerated to build portrait fast)
 *   - After week 1: every 7 days
 */

import { supabase } from '../lib/supabase';
import { INDUSTRY_LABELS, GOAL_LABELS } from '../utils/profileHelpers';

const GROQ_KEY  = import.meta.env.VITE_GROQ_KEY;
const GROQ_BASE = 'https://api.groq.com/openai/v1';
const FAST_MODEL = 'llama-3.1-8b-instant';

const FIRST_CHECKIN_HOURS = 48;
const WEEK1_INTERVAL_HOURS = 48;
const REGULAR_INTERVAL_HOURS = 7 * 24;
const TIMEOUT_MS = 15_000;

// ── Is a check-in due? ────────────────────────────────────────────────────────
export function isCheckInDue(profile) {
  if (!profile?.role) return false;

  const now          = Date.now();
  const lastCheckin  = profile.last_checkin_at ? new Date(profile.last_checkin_at).getTime() : null;
  const checkinCount = profile.checkin_count || 0;

  // No check-ins done yet — due after 48h from portrait creation
  if (!lastCheckin) {
    const portraitAge = profile.portrait_updated_at
      ? now - new Date(profile.portrait_updated_at).getTime()
      : now;
    return portraitAge >= FIRST_CHECKIN_HOURS * 3_600_000;
  }

  const hoursSinceLastCheckin = (now - lastCheckin) / 3_600_000;

  // Week 1 (first 4 check-ins): every 48h
  if (checkinCount < 4) return hoursSinceLastCheckin >= WEEK1_INTERVAL_HOURS;

  // After week 1: weekly
  return hoursSinceLastCheckin >= REGULAR_INTERVAL_HOURS;
}

// ── Generate targeted questions based on portrait gaps ────────────────────────
export async function generateCheckInQuestions(profile) {
  const industry = INDUSTRY_LABELS[profile.industry] || profile.industry || 'your industry';
  const role     = profile.role || 'professional';
  const count    = profile.checkin_count || 0;

  // Determine what portrait layers are thin
  const gaps = [];
  if (!profile.recent_activity)              gaps.push('recent work activity');
  if (!profile.current_challenges?.length)   gaps.push('current challenges');
  if (!profile.learning_activity?.length)    gaps.push('recent learning');

  // Base questions — always ask at least one about recent work
  const baseQuestions = [
    `What have you been working on since we last spoke?`,
    `Has anything changed in your goals or direction lately?`,
    `Is there anything in your industry you've been paying attention to recently?`,
  ];

  // Gap-targeted questions
  const gapQuestions = {
    'current challenges': `What's the biggest challenge you're navigating right now?`,
    'recent learning':    `What have you been learning or exploring recently?`,
    'recent work activity': `Walk me through what a typical week looks like for you right now.`,
  };

  // For early check-ins (count < 3), use Groq to personalize questions
  // For later check-ins, use base questions (saves API calls)
  if (count < 3 && GROQ_KEY) {
    const questions = await generatePersonalizedQuestions(profile, industry, role, gaps);
    if (questions?.length) return questions.slice(0, 3);
  }

  // Fallback: pick from base + gap questions
  const selected = [...baseQuestions];
  for (const gap of gaps) {
    if (gapQuestions[gap] && !selected.includes(gapQuestions[gap])) {
      selected.splice(1, 0, gapQuestions[gap]); // insert after first question
      break;
    }
  }
  return selected.slice(0, 3);
}

async function generatePersonalizedQuestions(profile, industry, role, gaps) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_KEY}` },
      body: JSON.stringify({
        model: FAST_MODEL,
        messages: [{
          role: 'user',
          content: `You are a professional advisor conducting a brief check-in with ${role} in ${industry}.
Generate exactly 3 short, conversational check-in questions (1 sentence each, no bullet points).
Focus on: recent work, ${gaps.length ? gaps.join(', ') : 'goals and challenges'}.
Tone: like a trusted colleague asking over coffee — warm, direct, not clinical.
Return JSON: { "questions": ["q1", "q2", "q3"] }`,
        }],
        response_format: { type: 'json_object' },
        max_tokens: 200,
        temperature: 0.6,
      }),
    });
    if (!res.ok) return null;
    const data    = await res.json();
    const content = data.choices?.[0]?.message?.content;
    const parsed  = content ? JSON.parse(content) : null;
    return parsed?.questions || null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ── Process responses → portrait delta ───────────────────────────────────────
export async function processCheckInResponses(profile, qa) {
  if (!GROQ_KEY || !qa.length) return null;

  const transcript = qa.map(({ q, a }) => `Q: ${q}\nA: ${a}`).join('\n\n');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_KEY}` },
      body: JSON.stringify({
        model: FAST_MODEL,
        messages: [{
          role: 'user',
          content: `Extract professional context from this check-in conversation and return a JSON portrait update.

CHECK-IN TRANSCRIPT:
${transcript}

Return JSON with only fields that have clear evidence from the answers (omit fields with no evidence):
{
  "recent_activity": "1-2 sentence summary of what they've been working on (or empty string)",
  "current_challenges": ["challenge 1", "challenge 2"],
  "learning_activity": [{"topic": "topic name", "source": "where they're learning it", "date": "${new Date().toISOString().slice(0,10)}"}],
  "interests_boost": ["topic they showed interest in"]
}`,
        }],
        response_format: { type: 'json_object' },
        max_tokens: 300,
        temperature: 0.3,
      }),
    });
    if (!res.ok) return null;
    const data    = await res.json();
    const content = data.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ── Complete check-in — update portrait + record timestamp ───────────────────
export async function completeCheckIn(userId, profile, updateProfile, qa) {
  const delta = await processCheckInResponses(profile, qa);

  const portraitUpdates = {
    last_checkin_at: new Date().toISOString(),
    checkin_count:   (profile.checkin_count || 0) + 1,
  };

  if (delta) {
    if (delta.recent_activity)              portraitUpdates.recent_activity    = delta.recent_activity;
    if (delta.current_challenges?.length)   portraitUpdates.current_challenges = delta.current_challenges;

    if (delta.learning_activity?.length) {
      portraitUpdates.learning_activity = [
        ...(profile.learning_activity || []),
        ...delta.learning_activity,
      ].slice(-10); // keep last 10
    }

    // Boost interest graph topics mentioned in check-in
    if (delta.interests_boost?.length) {
      let graph = [...(profile.interests_graph || [])];
      for (const topic of delta.interests_boost) {
        const existing = graph.find(t => t.topic === topic);
        if (existing) {
          graph = graph.map(t => t.topic === topic
            ? { ...t, weight: Math.min(10, t.weight + 1), last_updated: new Date().toISOString() }
            : t
          );
        } else {
          graph.push({ topic, weight: 1, last_updated: new Date().toISOString() });
        }
      }
      portraitUpdates.interests_graph = graph;
    }
  }

  await updateProfile(portraitUpdates);
  return delta;
}
