import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ActionCard from './ActionCard';
import InsightCard from './InsightCard';
import { useUserProfile } from '../context/UserProfileContext';
import { getGreeting, getIndustryLabel } from '../utils/profileHelpers';
import { useMarketNews } from '../hooks/useMarketNews';
import { useInsights } from '../hooks/useInsights';
import CheckinCard from './CheckinCard';
import { isCheckInDue } from '../services/checkin';
import { chat, buildSystemPrompt, ANALYSIS_MODEL } from '../services/ai';

// Image bank for AI-generated action cards, keyed by signal category
const CATEGORY_IMAGES = {
  Technology:     'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=400&auto=format&fit=crop',
  Regulatory:     'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=400&auto=format&fit=crop',
  'Supply Chain': 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?q=80&w=400&auto=format&fit=crop',
  Energy:         'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?q=80&w=400&auto=format&fit=crop',
  Geopolitical:   'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?q=80&w=400&auto=format&fit=crop',
};

const VISIT_KEY = 'jarvis_last_visit';

function msSince(ts) {
  const diff = Date.now() - ts;
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor(diff / 60_000);
  if (d > 0) return `${d} day${d > 1 ? 's' : ''}`;
  if (h > 0) return `${h} hour${h > 1 ? 's' : ''}`;
  if (m > 0) return `${m} minute${m > 1 ? 's' : ''}`;
  return 'moments';
}

// Industry-specific hero content
const INDUSTRY_HERO = {
  tech: {
    badge: 'URGENT',
    title: 'Strategic Market Entry',
    body: 'New indicators suggest a high-probability window for AI-driven expansion in the APAC region. Execute Phase 1 Protocol immediately to secure early-mover advantage.',
  },
  finance: {
    badge: 'ALERT',
    title: 'Interest-Rate Shift Detected',
    body: 'Fed signals suggest a 25 bps cut is more likely in Q4 than Q1. Bond yield inversions in 2-year vs 10-year are normalising — rebalance positioning within 72 hours.',
  },
  logistics: {
    badge: 'URGENT',
    title: 'Supply-Chain Disruption Incoming',
    body: 'Port congestion in SE Asia routes is projected to increase transit times by 22% in Q4. Recommend pivoting 30% of volume to local hub networks immediately.',
  },
  health: {
    badge: 'SIGNAL',
    title: 'Regulatory Window Opening',
    body: 'FDA fast-track designations for GLP-1 derivatives up 40% YoY. First-mover clinical partnerships in metabolic health could yield 3–5× ROI vs. standard timelines.',
  },
  retail: {
    badge: 'OPPORTUNITY',
    title: 'Consumer Sentiment Inflection',
    body: 'Post-holiday demand recovery is tracking 8% above analyst consensus. Premium-value tier is outperforming across all cohorts — repricing strategy recommended this week.',
  },
};

const DEFAULT_HERO = {
  badge: 'URGENT',
  title: 'Strategic Market Entry',
  body: 'New indicators suggest a high-probability window for Neo-Tech expansion in the APAC region. Execute Phase 1 Protocol immediately to secure early-mover advantage.',
};

export default function MainArea() {
  const navigate = useNavigate();
  const { profile, aiProfile } = useUserProfile();

  const [briefing, setBriefing]             = useState('');
  const [briefingLoading, setBriefingLoading] = useState(false);
  const briefingDoneRef = useRef(false);

  const { news } = useMarketNews(8);

  // Generate the AI briefing once news + profile are ready
  useEffect(() => {
    if (briefingDoneRef.current) return;
    if (!news.length) return;
    if (!profile.name && !profile.industry && !profile.role) return; // wait for profile

    briefingDoneRef.current = true;
    setBriefingLoading(true);

    const prevVisit = localStorage.getItem(VISIT_KEY);
    localStorage.setItem(VISIT_KEY, String(Date.now()));

    const sinceText = prevVisit
      ? `the user last visited ${msSince(parseInt(prevVisit, 10))} ago`
      : "this is the user's first session today";

    const headlines = news
      .slice(0, 7)
      .map(n => `• ${n.title} [${n.category}]`)
      .join('\n');

    chat(
      [
        { role: 'system', content: buildSystemPrompt(profile, 'Command Center — morning briefing', 'brief') },
        {
          role: 'user',
          content: [
            `${sinceText}. Write a 2–3 sentence executive briefing of the most important developments since then, based on these recent headlines:`,
            ``,
            headlines,
            ``,
            `Focus on what's most relevant for their role and industry. Be direct — lead with the highest-impact item.`,
          ].join('\n'),
        },
      ],
      ANALYSIS_MODEL,
    )
      .then(text => { setBriefing(text); setBriefingLoading(false); })
      .catch(() => setBriefingLoading(false));
  }, [news, profile]);

  const { insights, generating } = useInsights(profile);
  const [dismissedIds,   setDismissedIds]   = useState(new Set());
  const [checkinDone,    setCheckinDone]    = useState(false);
  const showCheckin = !checkinDone && isCheckInDue(profile);

  const greeting      = getGreeting();
  const firstName     = (profile.name || '').split(' ')[0] || 'there';
  const industryLabel = getIndustryLabel(profile.industry);

  // AI-generated hero content takes priority; fall back to static per-industry content
  const hero = aiProfile
    ? { badge: aiProfile.heroBadge || 'SIGNAL', title: aiProfile.heroTitle, body: aiProfile.heroBody }
    : (INDUSTRY_HERO[profile.industry] || DEFAULT_HERO);

  // AI-generated priority actions (up to 2); fall back to null (renders hardcoded cards below)
  const aiActions = aiProfile?.priorityActions?.slice(0, 2) ?? null;

  return (
    <main className="main-content">

      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ marginBottom: '0.75rem' }}>{greeting}, {firstName}</h1>

        {/* AI briefing IS the subtitle — inline, no separate card */}
        {briefingLoading && !briefing ? (
          <div style={{ display: 'flex', gap: '5px', alignItems: 'center', paddingTop: '0.25rem' }}>
            {[0, 1, 2].map(i => (
              <div key={i} style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#94a3b8', animation: 'typingBounce 1.2s infinite', animationDelay: `${i * 0.2}s` }} />
            ))}
          </div>
        ) : briefing ? (
          <p style={{ fontSize: '1.05rem', maxWidth: '640px', lineHeight: 1.7, color: 'var(--text-secondary)', margin: 0 }}>
            {briefing.replace(/\*\*(.*?)\*\*/g, '$1')}
          </p>
        ) : (
          <p style={{ fontSize: '1.05rem', maxWidth: '600px', lineHeight: 1.6, color: 'var(--text-secondary)', margin: 0 }}>
            {profile.industry
              ? `Systems are nominal. Your ${industryLabel} intelligence environment is ready.`
              : "Systems are nominal. Your intelligence environment is ready."}
          </p>
        )}
      </div>

      <div
        className="hero-card animate-fade-in"
        onClick={() => navigate('/industry-signals')}
        style={{ cursor: 'pointer' }}
      >
        <div className="hero-content">
          <span className="badge urgent" style={{ marginBottom: '1rem' }}>{hero.badge}</span>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>{hero.title}</h2>
          <p style={{ fontSize: '0.95rem', marginBottom: '1.5rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            {hero.body}
          </p>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button
              className="btn btn-primary"
              onClick={(e) => { e.stopPropagation(); navigate('/tasks'); }}
            >
              Execute Now
            </button>
            <button
              className="btn"
              style={{ color: 'var(--text-secondary)', background: 'transparent' }}
              onClick={(e) => { e.stopPropagation(); navigate('/industry-signals'); }}
            >
              View Data Source
            </button>
          </div>
        </div>
        <div className="hero-graphic">
          <svg width="120" height="120" viewBox="0 0 120 120">
            <path className="wave-line" d="M10 60 C 35 10, 85 110, 110 60" />
            <circle cx="10" cy="60" r="3" fill="#3b82f6" />
            <circle cx="110" cy="60" r="3" fill="#3b82f6" />
          </svg>
        </div>
      </div>

      <div className="priority-actions animate-fade-in" style={{ animationDelay: '0.1s' }}>
        <div className="section-title">
          <h3>
            <span style={{ color: '#38bdf8', fontSize: '1.1rem', fontWeight: 800 }}>!</span> Today's Brief
          </h3>
          {generating
            ? <span className="count" style={{ color: '#0284c7' }}>Generating insights…</span>
            : <span className="count">{insights.filter(i => !dismissedIds.has(i.id)).length} INSIGHTS</span>
          }
        </div>

        {/* Check-in card — shown when due, above insights */}
        {showCheckin && (
          <CheckinCard onComplete={() => setCheckinDone(true)} />
        )}

        {/* Real advisory insights from the engine */}
        {insights.filter(i => !dismissedIds.has(i.id)).slice(0, 4).map(insight => (
          <InsightCard
            key={insight.id}
            insight={insight}
            onDismiss={() => setDismissedIds(prev => new Set([...prev, insight.id]))}
          />
        ))}

        {/* Fallback to AI action cards while insights are being generated */}
        {!insights.length && !generating && aiActions && aiActions.map((action, i) => (
          <ActionCard
            key={i}
            title={action.title}
            description={action.description}
            impact={action.impact}
            impactType={action.impactType}
            time="AI · Based on your profile"
            buttonText={i === 0 ? 'Take Action' : 'Review'}
            buttonType={i === 0 ? 'primary' : 'dark'}
            imageSrc={CATEGORY_IMAGES[action.category] || CATEGORY_IMAGES.Technology}
            onClick={() => navigate('/tasks')}
            onButtonClick={() => navigate('/tasks')}
          />
        ))}

        {/* Fallback hardcoded cards if nothing else is available */}
        {!insights.length && !generating && !aiActions && (
          <>
            <ActionCard
              title="Adjust Pricing Model"
              description="New Section 4 regulations detected for EMEA. Immediate adjustment advised to maintain a 15% margin compliance."
              impact="HIGH IMPACT"
              impactType="urgent"
              time="Detected 2h ago"
              buttonText="Review Guidance"
              buttonType="primary"
              imageSrc="https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=400&auto=format&fit=crop"
              onClick={() => navigate('/tasks')}
              onButtonClick={() => navigate('/tasks')}
            />
            <ActionCard
              title="Supply Chain Diversification"
              description="Logistic delays in SE Asia routes projected to increase by 22% in Q4. Recommend pivoting 30% volume to local hubs."
              impact="MEDIUM IMPACT"
              impactType="medium"
              time="Detected 5h ago"
              buttonText="View Alternatives"
              buttonType="dark"
              imageSrc="https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?q=80&w=400&auto=format&fit=crop"
              onClick={() => navigate('/tasks')}
              onButtonClick={() => navigate('/tasks')}
            />
          </>
        )}

        {/* Generating skeleton */}
        {generating && !insights.length && (
          <div style={{ background: 'white', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', marginBottom: '0.75rem' }}>
              {[0,1,2].map(i => (
                <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#3b82f6', animation: 'typingBounce 1.2s infinite', animationDelay: `${i * 0.2}s` }} />
              ))}
            </div>
            <p style={{ margin: 0, fontSize: '0.875rem' }}>Your advisor is generating personalized insights…</p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes typingBounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-5px)} }
      `}</style>
    </main>
  );
}
