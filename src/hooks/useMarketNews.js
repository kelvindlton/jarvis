import { useState, useEffect } from 'react';
import { fetchNews, relTime } from '../services/market';

// ── Keyword → IndustrySignals category mapping ────────────────────────────────
const CATEGORY_RULES = [
  { cat: 'Technology',   words: ['ai', 'chip', 'semiconductor', 'nvidia', 'tech', 'software', 'cloud', 'cyber', 'intel', 'apple', 'microsoft', 'google', 'meta', 'openai', 'robot'] },
  { cat: 'Energy',       words: ['oil', 'gas', 'opec', 'energy', 'solar', 'wind', 'renewabl', 'crude', 'lng', 'coal', 'nuclear', 'petroleum'] },
  { cat: 'Supply Chain', words: ['supply', 'chain', 'shipping', 'freight', 'port', 'cargo', 'logistics', 'inventory', 'tariff', 'trade', 'import', 'export'] },
  { cat: 'Regulatory',   words: ['regulation', 'sec', 'fda', 'doj', 'antitrust', 'compliance', 'policy', 'legislation', 'congress', 'fed rate', 'monetary'] },
  { cat: 'Geopolitical', words: ['war', 'sanction', 'ukraine', 'russia', 'china', 'taiwan', 'nato', 'missile', 'election', 'biden', 'trump', 'geopolit'] },
];

function detectCategory(headline, summary) {
  const text = (headline + ' ' + summary).toLowerCase();
  for (const { cat, words } of CATEGORY_RULES) {
    if (words.some(w => text.includes(w))) return cat;
  }
  return 'Technology'; // safe default — most financial news touches tech
}

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=600&auto=format&fit=crop';

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useMarketNews(maxItems = 12) {
  const [news, setNews]       = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNews('general')
      .then(items => {
        if (!Array.isArray(items)) return;
        const signals = items
          .filter(item => item.headline && item.summary)
          .slice(0, maxItems)
          .map((item, i) => ({
            id:         `live-${item.id ?? i}`,
            title:      item.headline,
            category:   detectCategory(item.headline, item.summary),
            region:     'Global',
            impact:     'SIGNAL',
            impactType: 'medium',
            time:       relTime(item.datetime),
            description: item.summary,
            aiNote:     '',
            trend:      'up',
            sources:    1,
            featured:   false,
            imageSrc:   item.image || FALLBACK_IMAGE,
            url:        item.url,
            source:     item.source,
            isLiveNews: true,  // flag — opens URL instead of analysis drawer
            analysis:   null,
            entities:   [],
            timeline:   [],
            sourceLinks: item.url ? (() => { try { return [{ title: item.source, domain: new URL(item.url).hostname.replace('www.', ''), time: relTime(item.datetime) }]; } catch { return []; } })() : [],
          }));
        setNews(signals);
      })
      .catch(() => { /* silently keep [] */ })
      .finally(() => setLoading(false));
  }, [maxItems]);

  return { news, loading };
}
