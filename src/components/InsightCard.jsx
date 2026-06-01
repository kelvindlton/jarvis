/**
 * InsightCard — PRD §14.4 compliant insight card.
 *
 * 4-part structure: signal summary → interpretation → personal relevance → recommended action
 * Includes: intelligence type badge, insight type badge, confidence bar, feedback buttons.
 */
import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, Star, Bookmark, ChevronRight, Zap, Brain, TrendingUp } from 'lucide-react';
import { updateInsightStatus } from '../services/advisory';
import { useUserProfile } from '../context/UserProfileContext';

// PRD §14.8 color scheme
const INSIGHT_TYPE_COLORS = {
  opportunity: { bg: '#f0fdf4', text: '#15803d', border: '#86efac', label: 'Opportunity' },
  skill:       { bg: '#eff6ff', text: '#2563eb', border: '#93c5fd', label: 'Skill'        },
  threat:      { bg: '#fffbeb', text: '#b45309', border: '#fcd34d', label: 'Threat'       },
  directional: { bg: '#faf5ff', text: '#7c3aed', border: '#c4b5fd', label: 'Directional'  },
};

const INTELLIGENCE_TYPE_CONFIG = {
  signal:    { icon: TrendingUp, color: '#2563eb', label: 'Signal'   },
  pattern:   { icon: Brain,      color: '#15803d', label: 'Pattern'  },
  strategic: { icon: Zap,        color: '#7c3aed', label: 'Strategic' },
};

const PRIORITY_COLORS = {
  critical: '#ef4444',
  high:     '#f59e0b',
  medium:   '#3b82f6',
  low:      '#94a3b8',
};

function ConfidenceBar({ score }) {
  const pct    = Math.round((score ?? 0.5) * 100);
  const filled = Math.round(pct / 20); // 0–5 blocks
  const color  = pct >= 80 ? '#10b981' : pct >= 60 ? '#f59e0b' : '#94a3b8';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
      <span style={{ display: 'inline-flex', gap: '2px' }}>
        {[0,1,2,3,4].map(i => (
          <span key={i} style={{ width: '8px', height: '8px', borderRadius: '2px', background: i < filled ? color : '#e2e8f0' }} />
        ))}
      </span>
      <span style={{ fontWeight: 600, color }}>{pct}%</span>
    </span>
  );
}

export default function InsightCard({ insight, onDismiss }) {
  const { recordEngagement, recordAction } = useUserProfile();
  const [feedback, setFeedback]   = useState(insight.relevance_feedback || null);
  const [action,   setAction]     = useState(insight.action_status || null);
  const [saved,    setSaved]      = useState(insight.status === 'saved');
  const [expanded, setExpanded]   = useState(false);

  const typeStyle  = INSIGHT_TYPE_COLORS[insight.insight_type]       || INSIGHT_TYPE_COLORS.opportunity;
  const intelConf  = INTELLIGENCE_TYPE_CONFIG[insight.intelligence_type] || INTELLIGENCE_TYPE_CONFIG.signal;
  const IntelIcon  = intelConf.icon;
  const priority   = insight.priority || 'medium';

  // Mark as read on first render
  React.useEffect(() => {
    if (insight.status === 'unread') {
      updateInsightStatus(insight.id, { status: 'read', opened_at: new Date().toISOString() });
      recordEngagement({
        topic:             insight.insight_type,
        intelligence_type: insight.intelligence_type,
        insight_type:      insight.insight_type,
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleFeedback(value) {
    if (feedback === value) return;
    setFeedback(value);
    updateInsightStatus(insight.id, { relevance_feedback: value, feedback_at: new Date().toISOString() });
    if (value === 'not_relevant' && onDismiss) {
      updateInsightStatus(insight.id, { status: 'dismissed' });
      setTimeout(onDismiss, 300);
    }
  }

  function handleAction(value) {
    setAction(value);
    updateInsightStatus(insight.id, { action_status: value, action_updated_at: new Date().toISOString() });
    recordAction(insight.id, value);
  }

  function handleSave() {
    setSaved(true);
    updateInsightStatus(insight.id, { status: 'saved', saved_at: new Date().toISOString() });
  }

  return (
    <div style={{
      background: 'white',
      border: '1px solid var(--border-color)',
      borderRadius: '14px',
      overflow: 'hidden',
      transition: 'box-shadow 0.15s',
    }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.08)'}
      onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
    >
      {/* Priority stripe */}
      <div style={{ height: '3px', background: PRIORITY_COLORS[priority] }} />

      <div style={{ padding: '1.25rem 1.5rem' }}>

        {/* Header row — badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', flexWrap: 'wrap' }}>
          {/* Insight type */}
          <span style={{
            fontSize: '0.65rem', fontWeight: 700, padding: '2px 9px', borderRadius: '99px',
            background: typeStyle.bg, color: typeStyle.text,
            border: `1px solid ${typeStyle.border}`, textTransform: 'uppercase', letterSpacing: '0.05em',
          }}>
            {typeStyle.label}
          </span>

          {/* Intelligence type */}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.65rem', fontWeight: 700, color: intelConf.color, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <IntelIcon size={11} />
            {intelConf.label}
          </span>

          {/* Priority */}
          <span style={{ marginLeft: 'auto', fontSize: '0.65rem', fontWeight: 700, color: PRIORITY_COLORS[priority], textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {priority.charAt(0).toUpperCase() + priority.slice(1)} Priority
          </span>
        </div>

        {/* What happened */}
        <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 4px' }}>
          What happened
        </p>
        <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 1rem', lineHeight: 1.45 }}>
          {insight.signal_summary}
        </p>

        {/* Why this matters to you */}
        <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 4px' }}>
          Why this matters to you
        </p>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '0 0 1rem', lineHeight: 1.55 }}>
          {insight.personal_relevance}
        </p>

        {/* Recommended action */}
        <div style={{ background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0.875rem 1rem', marginBottom: '1rem' }}>
          <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <ChevronRight size={12} /> Recommended Action
          </p>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.5, fontWeight: 500 }}>
            {insight.recommended_action}
          </p>
        </div>

        {/* Expanded: interpretation + reasoning */}
        {expanded && (
          <div style={{ marginBottom: '1rem' }}>
            <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 4px' }}>
              Industry Context
            </p>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.65, margin: '0 0 1rem' }}>
              {insight.interpretation}
            </p>
            {insight.intelligence_type === 'strategic' && (
              <div style={{ background: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem' }}>
                <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#7c3aed', margin: '0 0 4px' }}>
                  STRATEGIC INSIGHT — Based on your profile, not external news
                </p>
                <p style={{ fontSize: '0.8rem', color: '#5b21b6', margin: 0, lineHeight: 1.5 }}>
                  {insight.reasoning_chain}
                </p>
              </div>
            )}
            {insight.supporting_sources?.length > 0 && (
              <div>
                <p style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', margin: '0 0 4px' }}>SOURCES</p>
                {insight.supporting_sources.map((s, i) => (
                  <a key={i} href={s.url} target="_blank" rel="noopener noreferrer"
                    style={{ fontSize: '0.8rem', color: '#2563eb', display: 'block', marginBottom: '2px' }}>
                    {s.name} ↗
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer — confidence + feedback + actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', borderTop: '1px solid var(--border-color)', paddingTop: '0.875rem' }}>

          {/* Confidence */}
          <ConfidenceBar score={insight.confidence_score} />

          <div style={{ flex: 1 }} />

          {/* Feedback */}
          <div style={{ display: 'flex', gap: '4px' }}>
            {[
              { value: 'relevant',       icon: ThumbsUp,   title: 'Relevant'     },
              { value: 'not_relevant',   icon: ThumbsDown, title: 'Not relevant' },
              { value: 'very_valuable',  icon: Star,       title: 'Very valuable' },
            ].map(({ value, icon: Icon, title }) => (
              <button
                key={value}
                title={title}
                onClick={() => handleFeedback(value)}
                style={{
                  width: '28px', height: '28px', borderRadius: '6px', border: '1px solid var(--border-color)',
                  background: feedback === value ? (value === 'not_relevant' ? '#fee2e2' : '#eff6ff') : 'white',
                  color: feedback === value ? (value === 'not_relevant' ? '#ef4444' : '#2563eb') : 'var(--text-muted)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 0.1s',
                }}
              >
                <Icon size={13} />
              </button>
            ))}
          </div>

          {/* Save */}
          <button
            onClick={handleSave}
            title="Save"
            style={{
              width: '28px', height: '28px', borderRadius: '6px', border: '1px solid var(--border-color)',
              background: saved ? '#eff6ff' : 'white', color: saved ? '#2563eb' : 'var(--text-muted)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Bookmark size={13} />
          </button>

          {/* Expand */}
          <button
            onClick={() => setExpanded(e => !e)}
            style={{
              fontSize: '0.75rem', fontWeight: 600, color: '#2563eb', background: 'transparent',
              border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px', padding: 0,
            }}
          >
            {expanded ? 'Less' : 'Read more'} <ChevronRight size={12} style={{ transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }} />
          </button>
        </div>

        {/* Action loop — shown after feedback */}
        {feedback && feedback !== 'not_relevant' && !action && (
          <div style={{ marginTop: '0.75rem', display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>What will you do?</span>
            {[
              { value: 'taken',        label: '✅ Done'         },
              { value: 'remind_later', label: '🔔 Remind me'   },
              { value: 'not_interested', label: '✗ Skip'       },
            ].map(({ value, label }) => (
              <button
                key={value}
                onClick={() => handleAction(value)}
                style={{
                  fontSize: '0.72rem', fontWeight: 600, padding: '3px 10px', borderRadius: '99px',
                  border: '1px solid var(--border-color)', background: 'white',
                  color: 'var(--text-secondary)', cursor: 'pointer',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {action && (
          <p style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            {action === 'taken' ? '✅ Marked as done' : action === 'remind_later' ? '🔔 We\'ll remind you' : '✗ Skipped'}
          </p>
        )}

      </div>
    </div>
  );
}
