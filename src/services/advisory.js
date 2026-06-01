/**
 * Advisory Engine — Phase 5
 *
 * Generates three intelligence types:
 *   Signal   — from an external signal matched to the user's portrait
 *   Strategic — from the portrait alone, no external signal required
 *   Pattern  — from behavioral history over time (stubbed until 30+ days of data)
 *
 * Every insight passes a 4-criterion quality gate before delivery.
 */

import { supabase } from '../lib/supabase';
import { INDUSTRY_LABELS, GOAL_LABELS } from '../utils/profileHelpers';

const GROQ_KEY      = import.meta.env.VITE_GROQ_KEY;
const GROQ_BASE     = 'https://api.groq.com/openai/v1';
const MODEL         = 'llama-3.3-70b-versatile';
const TIMEOUT_MS    = 20_000; // abort Groq call after 20s

// ── Portrait → text summary for prompt injection ──────────────────────────────
function portraitToText(profile) {
  const industry = INDUSTRY_LABELS[profile.industry] || profile.industry || 'not specified';
  const goals    = (profile.goals || []).map(g => GOAL_LABELS[g] || g).join(', ') || 'not specified';
  const skills   = (profile.skills || []).join(', ') || 'not specified';
  const context  = profile.context || 'not specified';
  const interests = (profile.interests || []).join(', ') || 'not specified';
  const challenges = (profile.current_challenges || []).join(', ');
  const activity   = profile.recent_activity || '';

  return [
    `Role: ${profile.role || 'Professional'}`,
    `Industry: ${industry}`,
    `Work context: ${context}`,
    `Skills: ${skills}`,
    `Goals: ${goals}`,
    `Interests: ${interests}`,
    challenges ? `Current challenges: ${challenges}` : '',
    activity   ? `Recent activity: ${activity}` : '',
  ].filter(Boolean).join('\n');
}

// ── Groq call — returns parsed JSON or null ───────────────────────────────────
async function callGroq(prompt) {
  if (!GROQ_KEY) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_KEY}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        max_tokens: 500,
        temperature: 0.5,
      }),
    });
    if (!res.ok) return null;
    const data    = await res.json();
    const content = data.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch (e) {
    if (e.name !== 'AbortError') console.warn('[advisory] Groq call failed:', e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ── Signal Insight ────────────────────────────────────────────────────────────
async function generateSignalInsight(signal, profile) {
  const portrait = portraitToText(profile);

  const prompt = `You are an elite professional advisor generating a personalized insight for a client.

USER PORTRAIT:
${portrait}

SIGNAL DETECTED:
Title: ${signal.title}
Category: ${signal.category}
Description: ${signal.description}
Source: ${signal.source}
Region: ${signal.region}

Generate a personalized advisory insight for this specific user. The insight must:
- Reference their specific role, industry, or goals (not generic advice)
- Name a specific tool, skill, platform, or niche in the recommended action
- Connect the action to a concrete career or economic outcome

Return a JSON object with EXACTLY these fields:
{
  "signal_summary": "one sentence: what was detected",
  "interpretation": "2-3 sentences: what this means for the professional landscape",
  "personal_relevance": "one sentence starting with 'For you as a [their role]...' — why this matters to them specifically",
  "recommended_action": "one specific actionable directive — name the tool/skill/platform and state the outcome (e.g. 'Try X this week — it could let you charge $Y more per project')",
  "insight_type": "opportunity OR skill OR threat OR directional",
  "confidence_score": 0.0 to 1.0,
  "reasoning_chain": "brief internal reasoning about why this is relevant to this user"
}`;

  const result = await callGroq(prompt);
  if (!result) return null;

  return {
    ...result,
    intelligence_type: 'signal',
    signal_id: signal.id,
    supporting_sources: signal.source_url
      ? [{ name: signal.source, url: signal.source_url }]
      : [],
  };
}

// ── Strategic Insight ─────────────────────────────────────────────────────────
async function generateStrategicInsight(profile) {
  const portrait = portraitToText(profile);

  const prompt = `You are an elite career advisor generating a strategic insight based purely on what you know about this professional — no external news required.

USER PORTRAIT:
${portrait}

Analyze their profile and generate a strategic insight that an experienced mentor would offer — something they may not have noticed about their own trajectory, positioning, or opportunity.

The insight must:
- Be derived entirely from their profile (not from news)
- Name a specific niche, specialization, skill, or career move
- Connect to a concrete career or economic outcome

Return a JSON object with EXACTLY these fields:
{
  "signal_summary": "one sentence: the pattern or observation from their profile",
  "interpretation": "2-3 sentences: what this means for their career trajectory",
  "personal_relevance": "one sentence: why this is specific to them (reference their role/goals/skills)",
  "recommended_action": "one specific actionable directive — name the exact move, skill, or niche",
  "insight_type": "opportunity OR skill OR directional",
  "confidence_score": 0.0 to 1.0,
  "reasoning_chain": "explain which profile elements led to this insight"
}`;

  const result = await callGroq(prompt);
  if (!result) return null;

  return {
    ...result,
    intelligence_type: 'strategic',
    signal_id: null,
    supporting_sources: [],
  };
}

// ── Quality Gate ──────────────────────────────────────────────────────────────
// All 4 criteria must pass. Returns { pass: bool, reason: string }
function applyQualityGate(insight, profile, existingInsights = []) {
  if (!insight) return { pass: false, reason: 'null insight' };

  // 1. Actionable — recommended_action must be specific (>40 chars, not generic)
  const action = insight.recommended_action || '';
  if (action.length < 40) return { pass: false, reason: 'action too short/generic' };
  const genericPhrases = ['explore', 'consider looking into', 'you might want', 'think about'];
  if (genericPhrases.some(p => action.toLowerCase().startsWith(p))) {
    return { pass: false, reason: 'action starts with a generic phrase' };
  }

  // 2. Personalized — must reference user context
  const relevance = (insight.personal_relevance || '').toLowerCase();
  const roleWord  = (profile.role || '').split(' ').find(w => w.length > 3)?.toLowerCase();
  const industryWord = (INDUSTRY_LABELS[profile.industry] || profile.industry || '').split(' ')[0]?.toLowerCase();
  const hasPersonalization = (roleWord && relevance.includes(roleWord))
    || (industryWord && relevance.includes(industryWord))
    || relevance.includes('your') || relevance.includes('you');
  if (!hasPersonalization) return { pass: false, reason: 'not personalized' };

  // 3. Novel — not too similar to recent insights
  const summary = (insight.signal_summary || '').toLowerCase();
  const isDuplicate = existingInsights.some(existing => {
    const existingSummary = (existing.signal_summary || '').toLowerCase();
    // Simple overlap check — share 4+ words
    const words    = summary.split(' ').filter(w => w.length > 4);
    const matches  = words.filter(w => existingSummary.includes(w));
    return matches.length >= 4;
  });
  if (isDuplicate) return { pass: false, reason: 'too similar to existing insight' };

  // 4. Credible — confidence must be above threshold
  if ((insight.confidence_score ?? 0) < 0.3) return { pass: false, reason: 'confidence below threshold' };

  return { pass: true, reason: 'all criteria met' };
}

// ── Priority Assignment ───────────────────────────────────────────────────────
function assignPriority(insight) {
  const score = insight.confidence_score ?? 0.5;
  const type  = insight.insight_type;
  if (type === 'threat' || score >= 0.85)  return 'critical';
  if (score >= 0.7)                         return 'high';
  if (score >= 0.5)                         return 'medium';
  return 'low';
}

// ── Load insights from DB ─────────────────────────────────────────────────────
export async function loadInsightsFromDB(userId, hoursBack = 48) {
  const since = new Date(Date.now() - hoursBack * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from('insights')
    .select('*')
    .eq('user_id', userId)
    .neq('status', 'dismissed')
    .gte('generated_at', since)
    .order('generated_at', { ascending: false })
    .limit(10);

  if (error) { console.warn('[advisory] DB load failed:', error.message); return []; }
  return data || [];
}

// ── Save insight to DB ────────────────────────────────────────────────────────
async function saveInsight(userId, insight, portraitVersion) {
  const row = {
    user_id:           userId,
    signal_id:         insight.signal_id || null,
    portrait_version:  portraitVersion || 1,
    signal_summary:    insight.signal_summary,
    interpretation:    insight.interpretation,
    personal_relevance: insight.personal_relevance,
    recommended_action: insight.recommended_action,
    supporting_sources: insight.supporting_sources || [],
    reasoning_chain:   insight.reasoning_chain,
    insight_type:      insight.insight_type || 'opportunity',
    intelligence_type: insight.intelligence_type || 'signal',
    priority:          assignPriority(insight),
    confidence_score:  insight.confidence_score || 0.5,
    delivery_format:   insight.confidence_score >= 0.5 ? 'proactive_brief' : 'weekly_report',
    status:            'unread',
  };

  const { data, error } = await supabase.from('insights').insert(row).select().single();
  if (error) { console.warn('[advisory] save failed:', error.message); return null; }
  return data;
}

// ── Update insight status / feedback ─────────────────────────────────────────
export async function updateInsightStatus(insightId, updates) {
  const { error } = await supabase
    .from('insights')
    .update({ ...updates })
    .eq('id', insightId);
  if (error) console.warn('[advisory] update failed:', error.message);
}

// ── Main engine — run for one user ───────────────────────────────────────────
export async function runAdvisoryEngine(userId, profile) {
  if (!userId || !profile) return [];

  // Load recent signals from DB
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: signals } = await supabase
    .from('signals')
    .select('*')
    .gte('created_at', since)
    .order('impact_score', { ascending: false })
    .limit(5);

  // Load existing insights for novelty check
  const existing = await loadInsightsFromDB(userId, 48);

  const portraitDepth = (profile.skills?.length || 0) + (profile.goals?.length || 0) + (profile.interests?.length || 0);
  const topSignals    = (signals || []).slice(0, 2);

  // Run all LLM calls in parallel
  const [signalResults, strategicResult] = await Promise.all([
    Promise.all(topSignals.map(s => generateSignalInsight(s, profile))),
    portraitDepth >= 3 ? generateStrategicInsight(profile) : Promise.resolve(null),
  ]);

  const candidates = [...signalResults, strategicResult].filter(Boolean);
  const generated  = [];

  for (const insight of candidates) {
    const gate = applyQualityGate(insight, profile, [...existing, ...generated]);
    if (gate.pass) {
      const saved = await saveInsight(userId, insight, profile.portrait_version);
      if (saved) generated.push(saved);
    }
  }

  return generated;
}
