/**
 * useSignals — loads real signals from Supabase, triggers ingestion when stale.
 * Falls back to the static ALL_SIGNALS if the DB is empty or errors.
 */
import { useState, useEffect } from 'react';
import { loadSignalsFromDB, ingestSignals, dbSignalToUI } from '../services/signals';

// Minimum signals before we consider the feed "fresh enough"
const MIN_FRESH = 4;
// How many hours before we re-ingest
const STALE_HOURS = 6;

// Module-level guard: dedupes ingestion across StrictMode's double-invoked
// effects (and remounts) so we only hit the sources once per industry.
const ingestInFlight = new Map(); // industryCode -> Promise

function ingestOnce(industryCode) {
  if (ingestInFlight.has(industryCode)) return ingestInFlight.get(industryCode);
  const p = ingestSignals(industryCode)
    .finally(() => ingestInFlight.delete(industryCode));
  ingestInFlight.set(industryCode, p);
  return p;
}

export function useSignals(industryCode = 'default', staticFallback = []) {
  const [signals,  setSignals]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [ingesting, setIngesting] = useState(false);

  useEffect(() => {
    let active = true; // only the latest mount commits state

    async function run() {
      setLoading(true);

      // 1. Try loading from DB first
      const dbRows = await loadSignalsFromDB(STALE_HOURS);
      if (!active) return;

      if (dbRows.length >= MIN_FRESH) {
        setSignals(dbRows.map(dbSignalToUI));
        setLoading(false);
        setIngesting(false);
        return;
      }

      // 2. Not enough fresh signals — show fallback immediately, then ingest
      if (staticFallback.length) setSignals(staticFallback);
      setLoading(false);
      setIngesting(true);

      // 3. Ingest in background (deduped across StrictMode/remounts)
      try {
        await ingestOnce(industryCode);
        const fresh = await loadSignalsFromDB(STALE_HOURS);
        if (active && fresh.length >= MIN_FRESH) {
          setSignals(fresh.map(dbSignalToUI));
        }
      } catch (e) {
        console.warn('[useSignals] ingest error:', e);
      } finally {
        if (active) setIngesting(false);
      }
    }

    run();
    return () => { active = false; };
  }, [industryCode]); // eslint-disable-line react-hooks/exhaustive-deps

  return { signals, loading, ingesting };
}
