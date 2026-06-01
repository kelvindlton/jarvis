/**
 * useInsights — loads advisory insights from Supabase for the current user.
 * Triggers the advisory engine when the cache is stale or empty.
 */
import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { loadInsightsFromDB, runAdvisoryEngine } from '../services/advisory';

const MIN_FRESH   = 1;   // minimum insights before we consider cache warm
const STALE_HOURS = 12;  // regenerate after this many hours

// Module-level guard: dedupes the expensive engine run across StrictMode's
// double-invoked effects (and remounts) so it only runs once per user.
const engineInFlight = new Map(); // userId -> Promise

function runEngineOnce(userId, profile) {
  if (engineInFlight.has(userId)) return engineInFlight.get(userId);
  const p = runAdvisoryEngine(userId, profile)
    .finally(() => engineInFlight.delete(userId));
  engineInFlight.set(userId, p);
  return p;
}

export function useInsights(profile) {
  const { user }                    = useAuth();
  const [insights,   setInsights]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!user || !profile?.role) return;

    let active = true; // only the latest mount commits state

    async function run() {
      setLoading(true);

      // 1. Try DB first
      const cached = await loadInsightsFromDB(user.id, STALE_HOURS);
      if (!active) return;
      if (cached.length >= MIN_FRESH) {
        setInsights(sortByPriority(cached));
        setLoading(false);
        setGenerating(false);
        return;
      }

      setLoading(false);
      setGenerating(true);

      try {
        // Deduped — StrictMode's second invoke awaits the same promise
        await runEngineOnce(user.id, profile);
        const all = await loadInsightsFromDB(user.id, STALE_HOURS);
        if (active) setInsights(sortByPriority(all));
      } catch (e) {
        console.warn('[useInsights] engine error:', e);
      } finally {
        if (active) setGenerating(false);
      }
    }

    run();
    return () => { active = false; };
  }, [user?.id, profile?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  return { insights, loading, generating };
}

const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
function sortByPriority(insights) {
  return [...insights].sort(
    (a, b) => (PRIORITY_ORDER[a.priority] ?? 4) - (PRIORITY_ORDER[b.priority] ?? 4)
  );
}
