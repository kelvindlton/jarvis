/**
 * Analyzes a user's onboarding data with Groq (JSON mode) and returns a
 * structured aiProfile used to personalize every page in Jarvis.
 *
 * Called once at onboarding completion AND auto-triggered on first load for
 * users who onboarded before this feature was introduced.
 */
import { INDUSTRY_LABELS, GOAL_LABELS } from '../utils/profileHelpers';

const KEY   = import.meta.env.VITE_GROQ_KEY;
const BASE  = 'https://api.groq.com/openai/v1';
const MODEL = 'llama-3.3-70b-versatile';

/**
 * @param {object} formData  — raw onboarding / profile fields
 * @returns {Promise<object|null>}  — structured aiProfile, or null on failure
 *
 * aiProfile shape:
 * {
 *   summary:          string,   // 2-sentence professional summary
 *   heroBadge:        string,   // URGENT | ALERT | SIGNAL | OPPORTUNITY
 *   heroTitle:        string,   // personalized hero card headline
 *   heroBody:         string,   // 2-3 sentence briefing specific to their role
 *   signalCategories: string[], // ordered list of relevant categories (up to 3)
 *   priorityActions:  [{title, description, impact, impactType, category}],
 *   learningPaths:    string[], // recommended course areas (up to 3)
 *   watchlistNote:    string,   // what to monitor in markets / signals
 *   keyRisk:          string,   // most important near-term risk
 * }
 */
export async function analyzeOnboarding(formData = {}) {
  if (!KEY) return null;

  const industry  = INDUSTRY_LABELS[formData.industry] || formData.industry || 'Not specified';
  const goals     = (formData.goals     || []).map(g => GOAL_LABELS[g]  || g).join(', ') || 'Not specified';
  const skills    = (formData.skills    || []).join(', ') || 'Not specified';
  const interests = (formData.interests || []).join(', ') || 'Not specified';
  const context   = formData.context   || 'Not specified';
  const role      = formData.role      || 'Business Professional';
  const name      = formData.name      || 'the user';

  const prompt = [
    `You are Jarvis, an elite business intelligence AI. Analyze this professional's onboarding profile and generate a highly personalized advisory configuration.`,
    ``,
    `USER PROFILE:`,
    `- Name: ${name}`,
    `- Role / Title: ${role}`,
    `- Industry: ${industry}`,
    `- Professional Goals: ${goals}`,
    `- Key Skills: ${skills}`,
    `- Interests: ${interests}`,
    `- Current Situation / Context: ${context}`,
    ``,
    `Generate a JSON object with EXACTLY this structure (no extra fields, no markdown):`,
    `{`,
    `  "summary": "2-sentence professional summary explaining their advisory needs and focus areas",`,
    `  "heroBadge": "one of: URGENT | ALERT | SIGNAL | OPPORTUNITY",`,
    `  "heroTitle": "A compelling intelligence alert headline specific to their role/industry (max 7 words)",`,
    `  "heroBody": "2-3 sentence briefing specific to their role, industry, and goals — concrete, actionable, no generic filler",`,
    `  "signalCategories": ["most relevant category from: Technology, Supply Chain, Regulatory, Energy, Geopolitical", "second most relevant", "optional third"],`,
    `  "priorityActions": [`,
    `    {`,
    `      "title": "Action title (max 5 words)",`,
    `      "description": "1-2 sentence description of what to do and why it matters for their specific situation",`,
    `      "impact": "HIGH IMPACT or MEDIUM IMPACT",`,
    `      "impactType": "urgent or medium",`,
    `      "category": "one of: Technology, Supply Chain, Regulatory, Energy, Geopolitical"`,
    `    },`,
    `    {`,
    `      "title": "Second priority action",`,
    `      "description": "1-2 sentence description",`,
    `      "impact": "HIGH IMPACT or MEDIUM IMPACT",`,
    `      "impactType": "urgent or medium",`,
    `      "category": "one of: Technology, Supply Chain, Regulatory, Energy, Geopolitical"`,
    `    }`,
    `  ],`,
    `  "learningPaths": ["recommended course category 1", "course category 2", "optional third"],`,
    `  "watchlistNote": "One sentence about which market signals or indicators this person should monitor closely",`,
    `  "keyRisk": "The single most critical risk factor for their industry and role right now (1 sentence)"`,
    `}`,
  ].join('\n');

  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        max_tokens: 1200,
        temperature: 0.65,
      }),
    });

    if (!res.ok) {
      console.warn('[Jarvis] onboarding analysis failed:', res.status);
      return null;
    }

    const data    = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content);

    // Validate required keys exist before returning
    if (!parsed.heroTitle || !parsed.heroBody || !parsed.priorityActions) return null;

    return parsed;
  } catch (e) {
    console.warn('[Jarvis] onboarding analysis error:', e);
    return null;
  }
}
