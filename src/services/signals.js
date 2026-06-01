/**
 * Signal Pipeline — Phase 4
 *
 * Fetches from CORS-friendly sources (Hacker News, Reddit),
 * classifies with Groq, deduplicates, and persists to Supabase.
 *
 * Sources active now (client-side, no CORS issues):
 *   - Hacker News public API
 *   - Reddit .json endpoints (public subreddits)
 */

import { supabase } from '../lib/supabase';

const GROQ_KEY  = import.meta.env.VITE_GROQ_KEY;
const GROQ_BASE = 'https://api.groq.com/openai/v1';
const FAST_MODEL = 'llama-3.1-8b-instant';

// ── Category keyword pre-filter ───────────────────────────────────────────────
const CATEGORY_KEYWORDS = {
  Technology:      ['ai ', 'llm', 'gpt', 'software', 'startup', 'api', 'gpu', 'chip', 'saas', 'cloud', 'framework', 'open source', 'developer', 'launch', 'model', 'agent', 'tool release', 'platform'],
  Regulatory:      ['regulation', 'law', 'policy', 'compliance', 'ban', 'government', 'fda', 'sec', 'gdpr', 'antitrust', 'legislation', 'tariff', 'sanction', 'ruling', 'fine'],
  'Supply Chain':  ['supply chain', 'logistics', 'shipping', 'manufacturing', 'inventory', 'disruption', 'port', 'shortage', 'factory', 'production', 'warehouse'],
  Energy:          ['energy', 'oil', 'gas', 'solar', 'renewable', 'carbon', 'climate', 'battery', 'electric', 'nuclear', 'grid', 'power'],
  Geopolitical:    ['trade war', 'sanction', 'geopolit', 'conflict', 'nato', 'export control', 'tariff war', 'election', 'geopolitical'],
};

// Industry → Reddit subreddits
const INDUSTRY_SUBREDDITS = {
  tech:      ['technology', 'programming', 'MachineLearning', 'artificial'],
  finance:   ['finance', 'investing', 'economics', 'FinancialCareers'],
  logistics: ['supplychain', 'logistics', 'manufacturing'],
  health:    ['healthcare', 'medicine', 'biotech'],
  retail:    ['retailnews', 'ecommerce', 'business'],
  default:   ['technology', 'business', 'worldnews'],
};

// ── Simple hash for deduplication ────────────────────────────────────────────
function hashString(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

// ── Keyword pre-filter ────────────────────────────────────────────────────────
function detectCategory(text) {
  const lower = text.toLowerCase();
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(kw => lower.includes(kw))) return cat;
  }
  return null;
}

// ── Hacker News fetcher ───────────────────────────────────────────────────────
async function fetchHackerNews(limit = 15) {
  try {
    const res  = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
    const ids  = await res.json();
    const top  = ids.slice(0, 30); // fetch from top 30, take best

    const stories = await Promise.all(
      top.map(id =>
        fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
          .then(r => r.json())
          .catch(() => null)
      )
    );

    return stories
      .filter(s => s && s.title && s.score > 50) // only reasonably popular
      .slice(0, limit)
      .map(s => ({
        title:      s.title,
        text:       s.text || '',
        url:        s.url || `https://news.ycombinator.com/item?id=${s.id}`,
        source:     'Hacker News',
        hash:       hashString(`hn-${s.id}`),
      }));
  } catch (e) {
    console.warn('[signals] HN fetch failed:', e.message);
    return [];
  }
}

// ── Reddit fetcher ────────────────────────────────────────────────────────────
async function fetchReddit(subreddits, limitPerSub = 5) {
  const results = [];
  for (const sub of subreddits) {
    try {
      const res  = await fetch(
        `https://www.reddit.com/r/${sub}/top.json?limit=${limitPerSub}&t=day`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const posts = data?.data?.children?.map(c => c.data) || [];
      posts.forEach(p => {
        results.push({
          title:  p.title,
          text:   p.selftext?.slice(0, 300) || '',
          url:    p.url || `https://reddit.com${p.permalink}`,
          source: `Reddit r/${sub}`,
          hash:   hashString(`reddit-${p.id}`),
        });
      });
    } catch (e) {
      console.warn(`[signals] Reddit r/${sub} failed:`, e.message);
    }
  }
  return results;
}

// ── Groq batch classifier ─────────────────────────────────────────────────────
async function batchClassify(items) {
  if (!GROQ_KEY || !items.length) return [];

  const numbered = items
    .map((item, i) => `${i + 1}. Title: "${item.title}"\n   Source: ${item.source}${item.text ? `\n   Detail: ${item.text.slice(0, 150)}` : ''}`)
    .join('\n\n');

  const prompt = `You are a signal classifier for a professional intelligence platform. Analyze these items and return a JSON array.

For each item that represents a meaningful professional industry signal (tool releases, market moves, regulatory changes, supply chain events, funding news, technology shifts), include it.
Skip: personal stories, opinion pieces, entertainment, sports, unrelated news.

Items:
${numbered}

Return a JSON array. Each element:
{
  "index": <1-based number>,
  "is_signal": <true or false>,
  "category": <"Technology" | "Regulatory" | "Supply Chain" | "Energy" | "Geopolitical">,
  "description": "<2 sentences: what happened and why it matters professionally>",
  "impact_score": <0.0–1.0, where 1.0 = major industry disruption>,
  "novelty_score": <0.0–1.0, where 1.0 = completely new development>,
  "region": "<Global | US | APAC | EMEA | EU | SE Asia | UK | China | India>",
  "entities": [{"name": "<entity>", "type": "<company|org|region|policy|technology>"}]
}

Only include items where is_signal is true. Return valid JSON array only, no markdown.`;

  try {
    const res = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_KEY}` },
      body: JSON.stringify({
        model: FAST_MODEL,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        max_tokens: 2000,
        temperature: 0.3,
      }),
    });
    if (!res.ok) return [];
    const data    = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return [];
    const parsed = JSON.parse(content);
    // Groq json_object mode wraps in an object — handle both array and {signals:[...]}
    const arr = Array.isArray(parsed) ? parsed : (parsed.signals || parsed.items || Object.values(parsed)[0] || []);
    return arr.filter(s => s.is_signal);
  } catch (e) {
    console.warn('[signals] Groq classify failed:', e.message);
    return [];
  }
}

// ── Load signals from Supabase ────────────────────────────────────────────────
export async function loadSignalsFromDB(hoursBack = 24) {
  const since = new Date(Date.now() - hoursBack * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from('signals')
    .select('*')
    .gte('created_at', since)
    .order('impact_score', { ascending: false })
    .limit(30);

  if (error) { console.warn('[signals] DB load failed:', error.message); return []; }
  return data || [];
}

// ── Full ingest pipeline ──────────────────────────────────────────────────────
export async function ingestSignals(industryCode = 'default') {
  const subs     = INDUSTRY_SUBREDDITS[industryCode] || INDUSTRY_SUBREDDITS.default;
  const [hnItems, redditItems] = await Promise.all([
    fetchHackerNews(20),
    fetchReddit(subs, 5),
  ]);

  const allRaw = [...hnItems, ...redditItems];

  // Rule pre-filter: keep items with a detectable category
  const filtered = allRaw.filter(item => detectCategory(item.title + ' ' + item.text));

  if (!filtered.length) return [];

  // Dedup: remove hashes already in DB
  const hashes = filtered.map(i => i.hash);
  const { data: existing } = await supabase
    .from('signals')
    .select('content_hash')
    .in('content_hash', hashes);

  const existingHashes = new Set((existing || []).map(r => r.content_hash));
  const newItems = filtered.filter(i => !existingHashes.has(i.hash));

  if (!newItems.length) return [];

  // LLM classify in batches of 10
  const classified = [];
  for (let i = 0; i < newItems.length; i += 10) {
    const batch   = newItems.slice(i, i + 10);
    const results = await batchClassify(batch);
    results.forEach(r => {
      const source = batch[r.index - 1];
      if (source) classified.push({ ...r, ...source });
    });
  }

  if (!classified.length) return [];

  // Save to Supabase
  const rows = classified.map(item => ({
    title:               item.title,
    description:         item.description || '',
    category:            item.category,
    source:              item.source,
    source_url:          item.url,
    region:              item.region || 'Global',
    detected_entities:   item.entities || [],
    impact_score:        Math.min(1, Math.max(0, item.impact_score ?? 0.5)),
    novelty_score:       Math.min(1, Math.max(0, item.novelty_score ?? 0.5)),
    content_hash:        item.hash,
  }));

  const { data: saved, error } = await supabase
    .from('signals')
    .upsert(rows, { onConflict: 'content_hash', ignoreDuplicates: true })
    .select();

  if (error) console.warn('[signals] DB save failed:', error.message);
  return saved || [];
}

// ── Map DB row → UI signal shape ──────────────────────────────────────────────
const CATEGORY_IMAGES = {
  Technology:     'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=600&auto=format&fit=crop',
  Regulatory:     'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=600&auto=format&fit=crop',
  'Supply Chain': 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?q=80&w=600&auto=format&fit=crop',
  Energy:         'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?q=80&w=600&auto=format&fit=crop',
  Geopolitical:   'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?q=80&w=600&auto=format&fit=crop',
};

function relativeTime(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 2)  return 'just now';
  if (m < 60) return `${m} minutes ago`;
  if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
  return `${d} day${d > 1 ? 's' : ''} ago`;
}

export function dbSignalToUI(s, index) {
  const score      = s.impact_score ?? 0.5;
  const isUrgent   = score >= 0.7;
  const confidence = Math.round(50 + s.novelty_score * 30 + score * 20);

  return {
    id:          s.id,
    title:       s.title,
    category:    s.category || 'Technology',
    region:      s.region   || 'Global',
    impact:      isUrgent ? 'HIGH IMPACT' : 'MEDIUM IMPACT',
    impactType:  isUrgent ? 'urgent' : 'medium',
    time:        relativeTime(s.created_at),
    description: s.description || s.title,
    aiNote:      '',   // generated on demand when user clicks Analyze
    trend:       score >= 0.6 ? 'up' : 'down',
    sources:     1,
    featured:    index === 0, // top signal is featured
    imageSrc:    CATEGORY_IMAGES[s.category] || CATEGORY_IMAGES.Technology,
    analysis: {
      confidence,
      sentiment:        score >= 0.6 ? 'Bearish' : 'Neutral',
      velocity:         score >= 0.75 ? 'Fast' : score >= 0.5 ? 'Medium' : 'Slow',
      financialImpact:  Math.round(score * 100),
      regulatoryRisk:   s.category === 'Regulatory' ? Math.round(score * 100) : Math.round(score * 40),
      supplyRisk:       s.category === 'Supply Chain' ? Math.round(score * 100) : Math.round(score * 30),
      marketVolatility: Math.round(score * 70),
      breakdown:        s.description || '',
    },
    entities:    (s.detected_entities || []).map(e => ({ name: e.name, type: e.type || 'company' })),
    timeline:    [{ time: relativeTime(s.created_at), event: `Signal detected from ${s.source}` }],
    sourceLinks: s.source_url
      ? [{ title: s.title, domain: new URL(s.source_url).hostname.replace('www.', ''), time: relativeTime(s.created_at) }]
      : [],
  };
}
