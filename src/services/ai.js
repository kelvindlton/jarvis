import { INDUSTRY_LABELS, GOAL_LABELS, getTopInterests } from '../utils/profileHelpers';

const KEY   = import.meta.env.VITE_GROQ_KEY;
const BASE  = 'https://api.groq.com/openai/v1';

// Use the fast model for chat, the smarter one for analysis
export const CHAT_MODEL     = 'llama-3.1-8b-instant';
export const ANALYSIS_MODEL = 'llama-3.3-70b-versatile';

// ── System prompt factory ─────────────────────────────────────────────────────
/**
 * Builds the Jarvis system prompt with task-type-aware portrait injection.
 *
 * taskType controls which portrait layers are injected:
 *   'chat'       — full portrait + conversation history context  (Layers 1–7)
 *   'signal'     — identity, skills, goals, context, interests   (Layers 1–5)
 *   'strategic'  — full portrait, all layers                     (Layers 1–8)
 *   'checkin'    — full portrait + situational focus             (Layers 1–6)
 *   'brief'      — identity, goals, interests, behavioral        (Layers 1–4 + 7)
 *   default      — identity + goals only                         (Layers 1–3)
 *
 * @param {object} profile      - full Professional Portrait object
 * @param {string} pageContext  - description of what the user is currently viewing
 * @param {string} taskType     - one of: 'chat' | 'signal' | 'strategic' | 'checkin' | 'brief'
 */
export function buildSystemPrompt(profile = {}, pageContext = '', taskType = 'default') {
  const name     = profile.name || 'the user';
  const role     = profile.role || 'business professional';
  const industry = INDUSTRY_LABELS[profile.industry] || profile.industry || 'business';
  const goals    = (profile.goals || []).map(g => GOAL_LABELS[g] || g).join(', ') || 'professional growth';
  const skills   = (profile.skills || []).join(', ') || 'not specified';
  const context  = profile.context || 'not specified';
  const topInterests = getTopInterests(profile.interests_graph || [], 5);
  const interests = topInterests.length
    ? topInterests.join(', ')
    : (profile.interests || []).join(', ') || 'not specified';

  // Layer 1–3: always included
  const baseLines = [
    'You are Jarvis, an elite AI industry advisor. Your role is to deliver specific, personalized, actionable guidance — never generic advice.',
    `— Name: ${name}`,
    `— Role: ${role}`,
    `— Industry: ${industry}`,
    `— Goals: ${goals}`,
  ];

  // Layer 2: Skills — included for signal, chat, strategic, checkin
  const skillLines = ['chat', 'signal', 'strategic', 'checkin', 'brief'].includes(taskType)
    ? [`— Skills: ${skills}`]
    : [];

  // Layer 4–5: Interests + Work Context — included for signal, chat, strategic, checkin, brief
  const contextLines = ['chat', 'signal', 'strategic', 'checkin', 'brief'].includes(taskType)
    ? [
        `— Interests: ${interests}`,
        `— Work context: ${context}`,
      ]
    : [];

  // Layer 6: Situational Awareness — included for chat, strategic, checkin
  const situationalLines = ['chat', 'strategic', 'checkin'].includes(taskType)
    ? buildSituationalLines(profile)
    : [];

  // Layer 7: Behavioral History — included for chat, strategic, brief
  const behavioralLines = ['chat', 'strategic', 'brief'].includes(taskType)
    ? buildBehavioralLines(profile)
    : [];

  // Layer 8: Pattern Memory — included for strategic only
  const patternLines = taskType === 'strategic'
    ? buildPatternLines(profile)
    : [];

  const profileSection = [
    'USER PORTRAIT:',
    ...baseLines,
    ...skillLines,
    ...contextLines,
    ...situationalLines,
    ...behavioralLines,
    ...patternLines,
  ].join('\n');

  const guidelines = [
    'GUIDELINES:',
    '• Every response must reference this user\'s specific role, industry, or goals — never respond generically.',
    '• Be concise, direct, and immediately actionable.',
    '• Use bullet points (•) for lists, **bold** for key terms.',
    '• Keep answers under 200 words unless deep analysis is explicitly requested.',
    '• Never fabricate statistics — only reference what was provided to you.',
    '• If recommending an action, name the specific tool, skill, platform, or niche.',
  ].join('\n');

  return [
    profileSection,
    pageContext ? `CURRENT CONTEXT: ${pageContext}` : '',
    guidelines,
  ].filter(Boolean).join('\n\n');
}

function buildSituationalLines(profile) {
  const lines = [];
  if (profile.recent_activity) lines.push(`— Recent activity: ${profile.recent_activity}`);
  if (profile.current_challenges?.length) {
    lines.push(`— Current challenges: ${profile.current_challenges.join(', ')}`);
  }
  if (profile.learning_activity?.length) {
    const recent = profile.learning_activity.slice(-3).map(l => l.topic).join(', ');
    lines.push(`— Recently learning: ${recent}`);
  }
  return lines;
}

function buildBehavioralLines(profile) {
  const h = profile.engagement_history || {};
  const lines = [];
  if (h.by_topic && Object.keys(h.by_topic).length) {
    const top = Object.entries(h.by_topic)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([topic]) => topic)
      .join(', ');
    lines.push(`— Most engaged topics: ${top}`);
  }
  if (h.by_intelligence_type && Object.keys(h.by_intelligence_type).length) {
    const top = Object.entries(h.by_intelligence_type)
      .sort(([, a], [, b]) => b - a)[0]?.[0];
    if (top) lines.push(`— Preferred insight type: ${top}`);
  }
  return lines;
}

function buildPatternLines(profile) {
  const lines = [];
  if (profile.detected_patterns?.length) {
    const recent = profile.detected_patterns.slice(-2).map(p => p.pattern).join('; ');
    lines.push(`— Detected patterns: ${recent}`);
  }
  if (profile.pattern_summaries?.length) {
    const latest = profile.pattern_summaries[profile.pattern_summaries.length - 1];
    if (latest?.text) lines.push(`— Pattern summary: ${latest.text}`);
  }
  return lines;
}

// ── Streaming chat ────────────────────────────────────────────────────────────
/**
 * Streams a chat completion from Groq.
 * @param {Array}    messages    - OpenAI-format [{role, content}]
 * @param {Function} onChunk     - called with each text delta
 * @param {Function} onDone      - called when the stream ends
 * @param {AbortSignal} signal   - optional AbortSignal to cancel the request
 * @param {string}   model       - Groq model ID (defaults to CHAT_MODEL)
 */
export async function streamChat(messages, onChunk, onDone, signal, model = CHAT_MODEL) {
  if (!KEY) {
    onChunk('⚠️ Groq API key not configured. Add VITE_GROQ_KEY to your .env file and restart the dev server.');
    onDone?.();
    return;
  }

  let res;
  try {
    res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        max_tokens: 512,
        temperature: 0.7,
      }),
      signal,
    });
  } catch (e) {
    if (e.name !== 'AbortError') {
      onChunk('⚠️ Network error — check your connection or API key.');
    }
    onDone?.();
    return;
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    onChunk(`⚠️ Groq API error ${res.status}: ${errText}`);
    onDone?.();
    return;
  }

  const reader  = res.body.getReader();
  const decoder = new TextDecoder();
  let   buffer  = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const raw = line.slice(6).trim();
        if (raw === '[DONE]') { onDone?.(); return; }
        try {
          const json  = JSON.parse(raw);
          const chunk = json.choices?.[0]?.delta?.content;
          if (chunk) onChunk(chunk);
        } catch { /* ignore malformed SSE chunks */ }
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') onChunk('\n⚠️ Stream interrupted.');
  }
  onDone?.();
}

// ── One-shot (non-streaming) chat ─────────────────────────────────────────────
/**
 * Single-turn completion. Returns the full response text.
 * @param {Array}  messages - OpenAI-format [{role, content}]
 * @param {string} model    - Groq model ID (defaults to ANALYSIS_MODEL)
 */
export async function chat(messages, model = ANALYSIS_MODEL) {
  if (!KEY) return '⚠️ Groq API key not configured.';

  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        max_tokens: 768,
        temperature: 0.7,
      }),
    });

    if (!res.ok) return `⚠️ Groq API error ${res.status}`;
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() ?? '';
  } catch {
    return '⚠️ Network error — check your connection.';
  }
}
