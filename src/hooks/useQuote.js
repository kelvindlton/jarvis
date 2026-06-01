import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchQuote, quoteToSparkline } from '../services/market';

// ── Live rolling time-series ──────────────────────────────────────────────────
// Finnhub's free tier returns 403 for the candle (history) endpoint, so we build
// a live series client-side: seed with a synthetic intraday shape from the first
// quote, then append a real price point on each poll. The line shifts left over
// time — a genuinely live chart without paid history access.
export function useLiveSeries(symbol, { intervalMs = 30_000, maxPoints = 48 } = {}) {
  const [series, setSeries] = useState([]); // [{ t, c }]
  const seededRef = useRef(false);

  useEffect(() => {
    seededRef.current = false;
    setSeries([]);
    let active = true;

    async function tick() {
      try {
        const q = await fetchQuote(symbol);
        if (!active || !q || !q.c) return;
        const now = Date.now();
        setSeries(prev => {
          let base = prev;
          if (!seededRef.current) {
            seededRef.current = true;
            const spark = quoteToSparkline(q, 12);
            base = spark.map((c, i) => ({ t: now - (spark.length - i) * intervalMs, c }));
          }
          return [...base, { t: now, c: q.c }].slice(-maxPoints);
        });
      } catch { /* keep existing series */ }
    }

    tick();
    const id = setInterval(tick, intervalMs);
    return () => { active = false; clearInterval(id); };
  }, [symbol, intervalMs, maxPoints]);

  return series;
}

// ── Single quote ──────────────────────────────────────────────────────────────
export function useQuote(symbol, refreshMs = 30_000) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const load = useCallback(async () => {
    if (!symbol) return;
    try {
      const q = await fetchQuote(symbol);
      // Finnhub returns c:0 when market is closed / symbol unknown
      setData({ ...q, sparkline: quoteToSparkline(q) });
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    load();
    const id = setInterval(load, refreshMs);
    return () => clearInterval(id);
  }, [load, refreshMs]);

  return { data, loading, error, refresh: load };
}

// ── Multiple quotes in one hook ───────────────────────────────────────────────
export function useMultiQuote(symbols, refreshMs = 30_000) {
  const [quotes, setQuotes]   = useState({});   // { [symbol]: { c, d, dp, sparkline, ... } }
  const [loading, setLoading] = useState(true);
  const keyRef = useRef('');

  const load = useCallback(async () => {
    if (!symbols?.length) return;
    try {
      const results = await Promise.allSettled(symbols.map(s => fetchQuote(s)));
      const next = {};
      symbols.forEach((sym, i) => {
        if (results[i].status === 'fulfilled') {
          const q = results[i].value;
          next[sym] = { ...q, sparkline: quoteToSparkline(q) };
        }
      });
      setQuotes(prev => ({ ...prev, ...next }));
    } catch (_) { /* keep stale data */ }
    finally { setLoading(false); }
  }, [symbols.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLoading(true);
    load();
    const id = setInterval(load, refreshMs);
    return () => clearInterval(id);
  }, [load, refreshMs]);

  return { quotes, loading, refresh: load };
}
