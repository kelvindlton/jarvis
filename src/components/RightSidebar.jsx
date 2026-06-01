import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Activity as ActivityIcon, RefreshCw, TrendingUp, TrendingDown, ShieldAlert } from 'lucide-react';
import { useMultiQuote } from '../hooks/useQuote';
import { useUserProfile } from '../context/UserProfileContext';
import { fmtPct } from '../services/market';

// Symbols shown in the Market Pulse strip
const STRIP_SYMBOLS = ['SPY', 'USO', 'GLD'];
const STRIP_LABELS  = ['Tech / SPY', 'Crude / USO', 'Gold / GLD'];

// Category → dot colour
const CAT_COLORS = {
  Technology:     '#0ea5e9',
  Regulatory:     '#c084fc',
  'Supply Chain': '#34d399',
  Energy:         '#f97316',
  Geopolitical:   '#f43f5e',
};

// Simple inline sparkline bar chart from sparkline array
function MiniBar({ sparkline }) {
  if (!sparkline?.length) return null;
  const min = Math.min(...sparkline);
  const max = Math.max(...sparkline);
  const range = max - min || 1;
  const bars  = sparkline.slice(-6);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', height: '40px', gap: '3px' }}>
      {bars.map((v, i) => {
        const h = Math.max(4, Math.round(((v - min) / range) * 36));
        return (
          <div
            key={i}
            style={{ flex: 1, height: `${h}px`, borderRadius: '2px 2px 0 0', background: i === bars.length - 1 ? '#0ea5e9' : '#bae6fd' }}
          />
        );
      })}
    </div>
  );
}

export default function RightSidebar() {
  const navigate = useNavigate();
  const { quotes, loading, refresh } = useMultiQuote(STRIP_SYMBOLS, 30_000);
  const { aiProfile } = useUserProfile();
  const [refreshing, setRefreshing] = React.useState(false);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try { await refresh(); } finally {
      // keep the spin visible briefly so the click always feels responsive
      setTimeout(() => setRefreshing(false), 600);
    }
  };

  // Build quick signal items from aiProfile or fall back to static placeholders
  const quickSignals = aiProfile?.priorityActions?.slice(0, 2).map((a, i) => ({
    title: a.title,
    time:  `AI · Based on your profile · ${a.category}`,
    color: CAT_COLORS[a.category] || '#0ea5e9',
  })) ?? [
    { title: 'Semiconductor allocation spike', time: '2 minutes ago · Global', color: '#0ea5e9' },
    { title: 'Rare earth tariff adjustment',   time: '1 hour ago · APAC',    color: '#c084fc' },
  ];

  return (
    <aside className="right-panel">
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Header row */}
      <div className="animate-fade-in" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.875rem', color: '#0ea5e9', fontWeight: 500 }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#0ea5e9' }} />
          Live system
        </div>
        <button
          className="btn btn-primary"
          onClick={handleRefresh}
          disabled={refreshing}
          style={{ borderRadius: '99px', padding: '0.4rem 1.25rem', display: 'flex', alignItems: 'center', gap: '5px', cursor: refreshing ? 'default' : 'pointer', opacity: refreshing ? 0.8 : 1 }}
        >
          <RefreshCw size={13} style={{ animation: refreshing ? 'spin 0.7s linear infinite' : 'none' }} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* Confidence card — uses aiProfile.keyRisk if available */}
      <div className="card animate-fade-in" style={{ padding: '1.5rem', background: '#f0f9ff', border: 'none', animationDelay: '0.1s' }}>
        {aiProfile?.keyRisk ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#0f172a', marginBottom: '0.75rem' }}>
              <ShieldAlert size={18} color="#ef4444" />
              Key Risk
            </div>
            <p style={{ fontSize: '0.8rem', color: '#0f172a', lineHeight: 1.55, margin: 0 }}>
              {aiProfile.keyRisk}
            </p>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#0f172a' }}>
                <Heart size={18} color="#0ea5e9" />
                Confidence
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0ea5e9' }}>88%</div>
            </div>
            <div style={{ height: '4px', background: '#cbd5e1', borderRadius: '4px', overflow: 'hidden', marginBottom: '0.5rem' }}>
              <div style={{ width: '88%', height: '100%', background: 'linear-gradient(90deg, #0ea5e9, #38bdf8)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              <span>OSV</span><span>OTR</span>
            </div>
          </>
        )}
      </div>

      {/* Quick Signals */}
      <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
        <h3 style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em', marginBottom: '1rem' }}>Quick Signals</h3>

        <div
          className="card"
          onClick={() => navigate('/industry-signals')}
          style={{ padding: '1.25rem', background: '#f0f9ff', border: 'none', marginBottom: '1rem', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '0.875rem', color: '#0f172a' }}>
              <ActivityIcon size={16} color="#0ea5e9" />
              Industry Signals
            </div>
            <span className="badge live">Live</span>
          </div>

          {/* AI-personalised or fallback signal items */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {quickSignals.map(s => (
              <div key={s.title} style={{ position: 'relative', paddingLeft: '1rem' }}>
                <div style={{ position: 'absolute', left: 0, top: '6px', width: '4px', height: '4px', background: s.color, borderRadius: '50%' }} />
                <div style={{ fontSize: '0.875rem', fontWeight: 500, color: '#0f172a', marginBottom: '0.25rem' }}>{s.title}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.time}</div>
              </div>
            ))}
          </div>

          {/* Watchlist note from aiProfile */}
          {aiProfile?.watchlistNote && (
            <div style={{ marginTop: '0.875rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
              <p style={{ fontSize: '0.72rem', color: '#475569', margin: 0, lineHeight: 1.5, fontStyle: 'italic' }}>
                {aiProfile.watchlistNote}
              </p>
            </div>
          )}
        </div>

        {/* Market Pulse strip — live data */}
        <div
          className="card animate-fade-in"
          onClick={() => navigate('/market-pulse')}
          style={{ padding: '1.5rem', background: '#f0f9ff', border: 'none', animationDelay: '0.3s', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '0.875rem', color: '#0f172a', marginBottom: '1.25rem' }}>
            <ActivityIcon size={16} color="#0ea5e9" />
            Market Pulse
          </div>

          {/* Live quote rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem', marginBottom: '1.25rem' }}>
            {STRIP_SYMBOLS.map((sym, i) => {
              const q    = quotes[sym];
              const isUp = (q?.dp ?? 0) >= 0;
              return (
                <div key={sym} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.875rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{STRIP_LABELS[i]}</span>
                  {loading && !q
                    ? <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>…</span>
                    : <span style={{ fontWeight: 600, color: isUp ? '#10b981' : '#ef4444', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        {isUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                        {fmtPct(q?.dp)}
                      </span>
                  }
                </div>
              );
            })}
          </div>

          {/* Mini bar chart from SPY sparkline */}
          <MiniBar sparkline={quotes['SPY']?.sparkline} />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.375rem' }}>
            <span>Open</span><span>Mid</span><span>Now</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
