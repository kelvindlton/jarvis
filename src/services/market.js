// ── Finnhub market data service ───────────────────────────────────────────────
// All calls are cached for TTL_MS to stay well inside the 60 req/min free-tier limit.

const KEY  = import.meta.env.VITE_FINNHUB_KEY;
const BASE = 'https://finnhub.io/api/v1';
const TTL_MS = 30_000; // 30 seconds

const _cache = new Map();

async function cachedFetch(url) {
  const now = Date.now();
  const hit = _cache.get(url);
  if (hit && now - hit.ts < TTL_MS) return hit.data;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Finnhub ${res.status}: ${url}`);
  const data = await res.json();
  _cache.set(url, { data, ts: now });
  return data;
}

// ── Quote ─────────────────────────────────────────────────────────────────────
// Returns { c, d, dp, h, l, o, pc, t }
//   c = current, d = change $, dp = change %, h = high, l = low, o = open, pc = prev close
export function fetchQuote(symbol) {
  return cachedFetch(`${BASE}/quote?symbol=${encodeURIComponent(symbol)}&token=${KEY}`);
}

// ── Candle ────────────────────────────────────────────────────────────────────
// resolution: '1' | '5' | '15' | '30' | '60' | 'D' | 'W' | 'M'
// Returns { c[], h[], l[], o[], t[], v[], s }  — s === 'ok' when data is present
export function fetchCandle(symbol, resolution, from, to) {
  const url = `${BASE}/stock/candle?symbol=${encodeURIComponent(symbol)}&resolution=${resolution}&from=${from}&to=${to}&token=${KEY}`;
  return cachedFetch(url);
}

// ── Forex candle (uses /forex/candle) ─────────────────────────────────────────
export function fetchForexCandle(symbol, resolution, from, to) {
  const url = `${BASE}/forex/candle?symbol=${encodeURIComponent(symbol)}&resolution=${resolution}&from=${from}&to=${to}&token=${KEY}`;
  return cachedFetch(url);
}

// ── Market news ───────────────────────────────────────────────────────────────
// category: 'general' | 'forex' | 'crypto' | 'merger'
export function fetchNews(category = 'general') {
  return cachedFetch(`${BASE}/news?category=${category}&token=${KEY}`);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Build a synthetic 9-point sparkline from a single quote object */
export function quoteToSparkline(q, points = 9) {
  const { pc = 0, o = 0, h = 0, l = 0, c = 0 } = q;
  if (!pc && !c) return Array(points).fill(0);

  const isUp = c >= pc;
  // Plausible intraday path: pc → o → extreme → extreme → c
  const raw = [pc, o, isUp ? l * 0.999 : h * 1.001, isUp ? h : l, isUp ? h * 0.999 : l * 1.001, c];

  const result = [];
  for (let i = 0; i < points; i++) {
    const t    = (i / (points - 1)) * (raw.length - 1);
    const lo   = Math.floor(t);
    const hi   = Math.min(lo + 1, raw.length - 1);
    const frac = t - lo;
    result.push(raw[lo] + (raw[hi] - raw[lo]) * frac);
  }
  return result;
}

/** Format a price for display given its magnitude */
export function fmtPrice(value, symbol = '') {
  if (!value || isNaN(value)) return '—';
  const sym = symbol.toLowerCase();
  const isForex = sym.includes('oanda:') || sym.includes('eur') || sym.includes('gbp') || sym.includes('usd');
  if (isForex) return value.toFixed(4);
  if (value >= 1000) return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (value >= 10)   return value.toFixed(2);
  return value.toFixed(4);
}

/** Format a percent change to "+1.23%" */
export function fmtPct(dp) {
  if (dp === undefined || dp === null || isNaN(dp)) return '—';
  return `${dp >= 0 ? '+' : ''}${dp.toFixed(2)}%`;
}

/** Relative time from unix timestamp */
export function relTime(unixTs) {
  const diff = Math.floor(Date.now() / 1000 - unixTs);
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
