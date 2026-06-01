import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  TrendingUp,
  TrendingDown,
  Globe,
  Zap,
  BarChart2,
  Clock,
  RefreshCw,
} from 'lucide-react';
import FloatingChat from './FloatingChat';
import { useMultiQuote, useLiveSeries } from '../hooks/useQuote';
import { useUserProfile } from '../context/UserProfileContext';
import { fmtPrice, fmtPct } from '../services/market';
import { chat, buildSystemPrompt, ANALYSIS_MODEL } from '../services/ai';

// ── Sparkline SVG ──────────────────────────────────────────────────────────────
function Sparkline({ data, color = '#3b82f6', height = 44, showArea = false }) {
  if (!data || data.length < 2) return <div style={{ height }} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const W = 100, H = height;
  const denom = data.length - 1 || 1;
  const pts = data.map((v, i) => [
    (i / denom) * W,
    H - 4 - ((v - min) / range) * (H - 8),
  ]);
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: `${H}px` }}>
      {showArea && <path d={area} fill={color} opacity={0.1} />}
      <path d={line} stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ── Area Chart for the hero panel ─────────────────────────────────────────────
function AreaChart({ data, color = '#3b82f6', labels = [] }) {
  if (!data || data.length < 2) return <div style={{ height: '120px' }} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const W = 400, H = 120;
  const pad = { t: 10, b: 24, l: 8, r: 8 };
  const iW = W - pad.l - pad.r;
  const iH = H - pad.t - pad.b;
  const denom = data.length - 1 || 1;
  const pts = data.map((v, i) => [
    pad.l + (i / denom) * iW,
    pad.t + iH - ((v - min) / range) * iH,
  ]);
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${(pad.l + iW).toFixed(1)},${pad.t + iH} L${pad.l},${pad.t + iH} Z`;
  const lastPt = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: '120px' }}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#areaGrad)" />
      <path d={line} stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastPt[0]} cy={lastPt[1]} r="3.5" fill={color} />
      <circle cx={lastPt[0]} cy={lastPt[1]} r="6" fill={color} opacity="0.2" />
      {labels.map((lbl, i) => {
        const x = pad.l + (i / (labels.length - 1 || 1)) * iW;
        return (
          <text key={i} x={x} y={H - 4} textAnchor="middle" fontSize="8" fill="#9ca3af" fontFamily="Inter, sans-serif">
            {lbl}
          </text>
        );
      })}
    </svg>
  );
}

// ── Skeleton pulse ─────────────────────────────────────────────────────────────
function Skel({ w = '100%', h = '1rem', r = '6px' }) {
  return (
    <div style={{ width: w, height: h, borderRadius: r, background: 'linear-gradient(90deg, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
  );
}

// ── Section definitions ───────────────────────────────────────────────────────
// Each item maps a display name to a Finnhub symbol.
// All values displayed as USD price ($) — forex tab uses US-listed currency ETFs (free tier).
const SECTION_DEFS = {
  indices: {
    label: 'Global Indices',
    items: [
      { name: 'S&P 500 (SPY)',     symbol: 'SPY',          color: '#3b82f6' },
      { name: 'NASDAQ 100 (QQQ)',  symbol: 'QQQ',          color: '#3b82f6' },
      { name: 'UK (EWU)',          symbol: 'EWU',          color: '#ef4444' },
      { name: 'Japan (EWJ)',       symbol: 'EWJ',          color: '#3b82f6' },
      { name: 'Germany (EWG)',     symbol: 'EWG',          color: '#3b82f6' },
      { name: 'Hong Kong (EWH)',   symbol: 'EWH',          color: '#ef4444' },
    ],
  },
  sectors: {
    label: 'Sectors (ETF)',
    items: [
      { name: 'Technology (XLK)',  symbol: 'XLK', isSector: true, color: '#3b82f6' },
      { name: 'Energy (XLE)',      symbol: 'XLE', isSector: true, color: '#ef4444' },
      { name: 'Financials (XLF)',  symbol: 'XLF', isSector: true, color: '#3b82f6' },
      { name: 'Healthcare (XLV)', symbol: 'XLV', isSector: true, color: '#3b82f6' },
      { name: 'Consumer (XLY)',   symbol: 'XLY', isSector: true, color: '#ef4444' },
      { name: 'Materials (XLB)',  symbol: 'XLB', isSector: true, color: '#3b82f6' },
    ],
  },
  commodities: {
    label: 'Commodities (ETF)',
    items: [
      { name: 'Gold (GLD)',        symbol: 'GLD',  color: '#f59e0b' },
      { name: 'Crude Oil (USO)',   symbol: 'USO',  color: '#ef4444' },
      { name: 'Nat. Gas (UNG)',    symbol: 'UNG',  color: '#ef4444' },
      { name: 'Silver (SLV)',      symbol: 'SLV',  color: '#6b7280' },
      { name: 'Copper (COPX)',     symbol: 'COPX', color: '#f59e0b' },
      { name: 'Bitcoin (IBIT)',    symbol: 'IBIT', color: '#f97316' },
    ],
  },
  forex: {
    label: 'Forex ETFs',
    items: [
      { name: 'Euro (FXE)',           symbol: 'FXE', color: '#3b82f6' },
      { name: 'British Pound (FXB)',  symbol: 'FXB', color: '#3b82f6' },
      { name: 'Japanese Yen (FXY)',   symbol: 'FXY', color: '#ef4444' },
      { name: 'Aus Dollar (FXA)',     symbol: 'FXA', color: '#ef4444' },
      { name: 'Cdn Dollar (FXC)',     symbol: 'FXC', color: '#3b82f6' },
      { name: 'Swiss Franc (FXF)',    symbol: 'FXF', color: '#3b82f6' },
    ],
  },
};

const HERO_SYMBOLS   = ['SPY', 'QQQ', 'GLD', 'FXE'];
const HERO_LABELS    = ['S&P 500 (SPY)', 'NASDAQ 100 (QQQ)', 'Gold (GLD)', 'Euro (FXE)'];

// ── Helpers ────────────────────────────────────────────────────────────────────
function displayValue(q) {
  if (!q) return '—';
  return `$${q.c?.toFixed(2) ?? '—'}`;
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function MarketPulse() {
  const { profile } = useUserProfile();
  const [activeSection, setActiveSection] = useState('indices');
  const [lastUpdated, setLastUpdated]     = useState(new Date());
  const [aiInsight, setAiInsight]         = useState('');
  const [insightLoading, setInsightLoading] = useState(false);
  const insightGeneratedRef               = useRef(false);

  // Hero stats — 4 always-fetched symbols
  const { quotes: heroQuotes, loading: heroLoading, refresh: heroRefresh } = useMultiQuote(HERO_SYMBOLS);

  // Active section items
  const sectionItems  = SECTION_DEFS[activeSection].items;
  const sectionSymbols = sectionItems.map(i => i.symbol);
  const { quotes: sectionQuotes, loading: sectionLoading } = useMultiQuote(sectionSymbols);

  // Live SPY series — polls the quote and accumulates a rolling, shifting line
  const liveSeries = useLiveSeries('SPY', { intervalMs: 30_000, maxPoints: 48 });

  // Refresh the "updated" timestamp whenever a new live point lands
  useEffect(() => {
    if (liveSeries.length) setLastUpdated(new Date());
  }, [liveSeries.length]);

  // Generate AI market insight once SPY data loads
  useEffect(() => {
    const spy = heroQuotes['SPY'];
    const gld = heroQuotes['GLD'];
    const uso = heroQuotes['USO'];
    if (!spy || insightGeneratedRef.current) return;
    insightGeneratedRef.current = true;
    setInsightLoading(true);

    const lines = [
      `Generate a 2-sentence market insight for a ${profile.role || 'business professional'} in ${profile.industry || 'business'} based on today's live data:`,
      ``,
      `• S&P 500 (SPY): $${spy.c?.toFixed(2)} | ${fmtPct(spy.dp)} today`,
      gld ? `• Gold (GLD): $${gld.c?.toFixed(2)} | ${fmtPct(gld.dp)}` : '',
      uso ? `• Crude Oil (USO): $${uso.c?.toFixed(2)} | ${fmtPct(uso.dp)}` : '',
      ``,
      `What is the most important takeaway and what should they watch or do?`,
    ].filter(Boolean).join('\n');

    chat(
      [
        { role: 'system', content: buildSystemPrompt(profile, 'Market Pulse — live market data') },
        { role: 'user',   content: lines },
      ],
      ANALYSIS_MODEL,
    )
      .then(text => { setAiInsight(text); setInsightLoading(false); })
      .catch(() => setInsightLoading(false));
  }, [heroQuotes, profile]); // re-check when quotes arrive

  const handleRefresh = () => {
    heroRefresh();
    setLastUpdated(new Date());
  };

  const spy    = heroQuotes['SPY'];
  const spyPct = spy?.dp;

  // Hero chart data: live rolling series (falls back to quote sparkline on first paint)
  const chartData = liveSeries.length ? liveSeries.map(p => p.c) : (spy?.sparkline ?? []);
  const chartLabels = (() => {
    if (!liveSeries.length) return [];
    const fmt = ts => { const d = new Date(ts); return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`; };
    const step = Math.max(1, Math.floor(liveSeries.length / 6));
    return liveSeries.map((p, i) => (i % step === 0 || i === liveSeries.length - 1 ? fmt(p.t) : ''));
  })();

  return (
    <main className="main-content">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

        {/* Header */}
        <div className="animate-fade-in" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '0.5rem' }}>
              <h1 style={{ fontSize: '2rem', marginBottom: 0 }}>Market Pulse</h1>
              <span className="badge live" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#0284c7', display: 'inline-block' }} />
                LIVE
              </span>
            </div>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', margin: 0 }}>
              Real-time quotes via Finnhub — ETF proxies for indices &amp; commodities. Refreshes every 30s.
            </p>
          </div>
          <button
            onClick={handleRefresh}
            className="btn"
            style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem', color: 'var(--text-muted)', background: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.45rem 0.875rem', flexShrink: 0 }}
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>

        {/* Hero stats strip */}
        <div className="animate-fade-in" style={{ display: 'flex', gap: '1rem', animationDelay: '0.05s' }}>
          {HERO_SYMBOLS.map((sym, i) => {
            const q     = heroQuotes[sym];
            const isUp  = (q?.dp ?? 0) >= 0;
            const val   = `$${q?.c?.toFixed(2) ?? '—'}`;
            return (
              <div key={sym} className="card" style={{ flex: 1, padding: '1rem 1.25rem', background: 'white' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.375rem' }}>
                  {HERO_LABELS[i]}
                </div>
                {heroLoading && !q
                  ? <><Skel w="70%" h="1.5rem" /><Skel w="40%" h="1rem" style={{ marginTop: '0.375rem' }} /></>
                  : <>
                      <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.2rem' }}>{val}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', fontWeight: 600, color: isUp ? '#10b981' : '#ef4444' }}>
                        {isUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {fmtPct(q?.dp)}
                      </div>
                    </>
                }
              </div>
            );
          })}
        </div>

        {/* Featured Chart — SPY */}
        <div className="card animate-fade-in" style={{ padding: '1.75rem 2rem', background: 'white', animationDelay: '0.1s' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.25rem' }}>
                <h2 style={{ fontSize: '1.1rem', marginBottom: 0 }}>SPY — S&amp;P 500 ETF (Live)</h2>
                {spy && (
                  <span style={{ fontSize: '0.65rem', fontWeight: 700, background: (spyPct ?? 0) >= 0 ? '#f0fdf4' : '#fef2f2', color: (spyPct ?? 0) >= 0 ? '#16a34a' : '#dc2626', padding: '2px 8px', borderRadius: '99px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {fmtPct(spyPct)}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={11} />
                Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} &nbsp;·&nbsp; NYSE
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              {spy
                ? <>
                    <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>${spy.c?.toFixed(2)}</div>
                    <div style={{ fontSize: '0.8rem', color: (spy.d ?? 0) >= 0 ? '#10b981' : '#ef4444', fontWeight: 600, marginTop: '0.25rem' }}>
                      {(spy.d ?? 0) >= 0 ? '▲' : '▼'} ${Math.abs(spy.d ?? 0).toFixed(2)} today
                    </div>
                  </>
                : <Skel w="100px" h="2rem" />
              }
            </div>
          </div>

          <AreaChart data={chartData} color="#3b82f6" labels={chartLabels} />

          <div style={{ display: 'flex', gap: '1.5rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
            {spy
              ? [
                  { label: 'Open',  val: `$${spy.o?.toFixed(2)}` },
                  { label: 'High',  val: `$${spy.h?.toFixed(2)}` },
                  { label: 'Low',   val: `$${spy.l?.toFixed(2)}` },
                  { label: 'Prev Close', val: `$${spy.pc?.toFixed(2)}` },
                ].map(d => (
                  <div key={d.label}>
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{d.label}</div>
                    <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>{d.val}</div>
                  </div>
                ))
              : <Skel w="300px" h="1rem" />
            }
          </div>
        </div>

        {/* Section tabs */}
        <div className="animate-fade-in" style={{ display: 'flex', gap: '0.375rem', animationDelay: '0.15s' }}>
          {Object.entries(SECTION_DEFS).map(([id, def]) => (
            <button
              key={id}
              onClick={() => setActiveSection(id)}
              style={{
                padding: '0.4rem 1rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 600,
                border: activeSection === id ? '1.5px solid #3b82f6' : '1.5px solid var(--border-color)',
                background: activeSection === id ? '#eff6ff' : 'white',
                color: activeSection === id ? '#3b82f6' : 'var(--text-secondary)',
                cursor: 'pointer', transition: 'all 0.15s ease',
              }}
            >
              {def.label}
            </button>
          ))}
        </div>

        {/* Section header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <BarChart2 size={16} color="#38bdf8" />
            {SECTION_DEFS[activeSection].label}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Globe size={12} /> Finnhub — live
          </span>
        </div>

        {/* Market cards grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          {sectionItems.map((item, idx) => {
            const q    = sectionQuotes[item.symbol];
            const isUp = (q?.dp ?? 0) >= 0;
            const color = q && q.dp !== undefined ? (isUp ? '#3b82f6' : '#ef4444') : item.color;

            return (
              <div key={item.name} className="card animate-fade-in" style={{ padding: '1.25rem 1.5rem', background: 'white', animationDelay: `${0.04 * idx}s` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>{item.name}</div>
                    {sectionLoading && !q
                      ? <Skel w="80px" h="1.5rem" />
                      : <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {q ? displayValue(q) : '—'}
                        </div>
                    }
                  </div>
                  {q && q.dp !== undefined && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', fontWeight: 700, color: isUp ? '#10b981' : '#ef4444', background: isUp ? '#f0fdf4' : '#fef2f2', padding: '4px 8px', borderRadius: '6px' }}>
                      {isUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                      {fmtPct(q.dp)}
                    </div>
                  )}
                </div>
                <Sparkline data={q?.sparkline ?? []} color={color} height={44} showArea />
              </div>
            );
          })}
        </div>

        {/* AI Market Insight */}
        <div className="card animate-fade-in" style={{ background: '#f0f9ff', border: 'none', padding: '1.25rem 1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.625rem' }}>
            <Zap size={14} color="#0284c7" />
            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.05em' }}>AI Market Insight</span>
            {insightLoading && <span style={{ fontSize: '0.65rem', color: '#0284c7' }}>· generating…</span>}
          </div>
          {insightLoading && !aiInsight ? (
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center', padding: '0.25rem 0' }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#93c5fd', animation: 'typingBounce 1.2s infinite', animationDelay: `${i * 0.2}s` }} />
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '0.875rem', color: '#0c4a6e', margin: 0, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
              {aiInsight || (spy
                ? `SPY ${(spy.dp ?? 0) >= 0 ? 'gained' : 'lost'} ${Math.abs(spy.dp ?? 0).toFixed(2)}% today. Use the Sectors tab to identify rotation opportunities.`
                : 'Loading market insight…'
              )}
            </p>
          )}
        </div>

      </div>

      <style>{`
        @keyframes shimmer {
          0%   { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
      <FloatingChat pageContext="Market Pulse" />
    </main>
  );
}
