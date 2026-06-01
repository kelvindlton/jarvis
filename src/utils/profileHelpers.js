// ── Industry ─────────────────────────────────────────────────────────────────
export const INDUSTRY_LABELS = {
  tech:      'Technology & Software',
  finance:   'Finance & FinTech',
  logistics: 'Supply Chain & Logistics',
  health:    'Healthcare & BioTech',
  retail:    'E-Commerce & Retail',
};

// Categories in IndustrySignals that belong to each industry
export const INDUSTRY_SIGNAL_MAP = {
  tech:      ['Technology', 'AI/ML', 'Cybersecurity'],
  finance:   ['Finance', 'Markets', 'FinTech', 'Regulatory'],
  logistics: ['Logistics', 'Supply Chain', 'Trade', 'Commodities'],
  health:    ['Healthcare', 'BioTech', 'Regulatory'],
  retail:    ['Retail', 'Consumer', 'E-Commerce', 'Logistics'],
};

// ── Goals ─────────────────────────────────────────────────────────────────────
export const GOAL_LABELS = {
  leadership:   'Ascending to Leadership',
  market:       'Market Expansion',
  optimization: 'Operational Efficiency',
};

// Courses in LearningHub that match each goal
export const GOAL_COURSE_MAP = {
  leadership:   ['Strategy', 'Executive Communication', 'Negotiation'],
  market:       ['Strategy', 'Market Intelligence', 'Finance'],
  optimization: ['Operations', 'Tech', 'Supply Chain Risk'],
};

// ── Context labels ────────────────────────────────────────────────────────────
export const CONTEXT_LABELS = {
  'Full-Time Employee':    'Full-Time Employee',
  'Freelancer / Consultant': 'Freelancer / Consultant',
  'Founder / Owner':       'Founder / Owner',
};

// ── Helpers ───────────────────────────────────────────────────────────────────
export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function getIndustryLabel(code) {
  return INDUSTRY_LABELS[code] || code || 'your industry';
}

export function getGoalLabels(goalIds = []) {
  return goalIds.map(id => GOAL_LABELS[id] || id).join(', ');
}

/** Returns true if the signal category is relevant to the user's industry */
export function isSignalRelevant(category, industryCode) {
  if (!industryCode) return true;
  const relevant = INDUSTRY_SIGNAL_MAP[industryCode] || [];
  return relevant.some(r => category?.toLowerCase().includes(r.toLowerCase()));
}

/** Returns true if the course category is relevant to the user's goals */
export function isCourseRelevant(courseCategory, goalIds = []) {
  if (!goalIds.length) return true;
  const relevant = goalIds.flatMap(id => GOAL_COURSE_MAP[id] || []);
  return relevant.some(r => courseCategory?.toLowerCase().includes(r.toLowerCase()));
}

// ── Portrait Completeness ─────────────────────────────────────────────────────
/**
 * Calculates how complete a user's Professional Portrait is.
 * Returns { score: 0–100, layers: { [layerName]: { complete: bool, pct: number } } }
 */
export function calcPortraitCompleteness(profile = {}) {
  const layers = {
    'Professional Identity': {
      complete: !!(profile.role && profile.industry),
      pct: scoreFields([profile.role, profile.industry], 2),
    },
    'Skills & Tools': {
      complete: (profile.skills?.length || 0) >= 2,
      pct: Math.min(100, Math.round(((profile.skills?.length || 0) / 5) * 100)),
    },
    'Goals': {
      complete: (profile.goals?.length || 0) >= 1,
      pct: Math.min(100, Math.round(((profile.goals?.length || 0) / 3) * 100)),
    },
    'Interests': {
      complete: (profile.interests?.length || 0) >= 2,
      pct: Math.min(100, Math.round(((profile.interests?.length || 0) / 5) * 100)),
    },
    'Work Context': {
      complete: !!profile.context,
      pct: profile.context ? 100 : 0,
    },
    'Situational Awareness': {
      complete: !!(profile.recent_activity || profile.current_challenges?.length),
      pct: scoreFields([profile.recent_activity, profile.current_challenges?.length > 0]),
    },
    'Behavioral History': {
      complete: hasEngagementData(profile.engagement_history),
      pct: hasEngagementData(profile.engagement_history) ? 100 : 0,
    },
    'Pattern Memory': {
      complete: (profile.detected_patterns?.length || 0) > 0,
      pct: Math.min(100, (profile.detected_patterns?.length || 0) * 20),
    },
  };

  const total = Object.values(layers).reduce((sum, l) => sum + l.pct, 0);
  const score = Math.round(total / Object.keys(layers).length);

  return { score, layers };
}

function scoreFields(values, requiredCount) {
  const filled   = values.filter(Boolean).length;
  const required = (typeof requiredCount === 'number' ? requiredCount : null) ?? values.length;
  if (!required) return 0;
  return Math.min(100, Math.round((filled / required) * 100));
}

function hasEngagementData(history = {}) {
  if (!history || typeof history !== 'object') return false;
  return Object.values(history).some(v =>
    (typeof v === 'object' && Object.keys(v).length > 0)
  );
}

// ── Interest Graph Helpers ────────────────────────────────────────────────────
/**
 * Adds weight to a topic in the interest graph, or creates it if new.
 * Returns the updated graph array.
 */
export function boostInterestTopic(graph = [], topic, delta = 1) {
  const existing = graph.find(t => t.topic === topic);
  if (existing) {
    return graph.map(t =>
      t.topic === topic
        ? { ...t, weight: Math.min(10, t.weight + delta), last_updated: new Date().toISOString() }
        : t
    );
  }
  return [...graph, { topic, weight: delta, last_updated: new Date().toISOString() }];
}

/**
 * Returns the top N topics from the interest graph by weight.
 */
export function getTopInterests(graph = [], n = 5) {
  return [...graph]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n)
    .map(t => t.topic);
}
