# CHANGELOG
> Append only. Document every significant change, in reverse chronological order (newest at top).
> Format: `## YYYY-MM-DD — Description`

---

## 2026-05-30 — Feature: Live Market Pulse chart

**Session Type:** Feature / Bug Fix
**AI Agent:** Claude Sonnet 4.6

- Market Pulse hero chart was static — it called Finnhub's candle/history endpoint, which returns **403 on the free tier**, so it always fell back to a synthetic single-quote sparkline.
- Added `useLiveSeries(symbol)` to `src/hooks/useQuote.js`: polls the quote endpoint every 30s, seeds an initial intraday shape, then appends a real price point per tick and shifts a rolling window (max 48 pts) — a genuinely live chart without paid history.
- `MarketPulse.jsx`: rewired hero chart to the live series (removed the dead `fetchCandle` path), heading now "Live", timestamp updates as points land.
- Hardened `AreaChart` + `Sparkline`: early-return on `< 2` points and guarded all divisors (`|| 1`) to stop `NaN` SVG attribute errors on single-point series.

---

## 2026-05-30 — UI Fix: Refresh button felt unresponsive

**Session Type:** Bug Fix
**AI Agent:** Claude Sonnet 4.6

- `RightSidebar.jsx` Refresh button was wired to `refresh` (quote refetch) but gave no visual feedback, so it felt unclickable. Added a `refreshing` state: spinning icon, "Refreshing…" label, and a brief disable so each click is obviously registered. Added local `spin` keyframe.

---

## 2026-05-30 — Bug Fix: Onboarding shown to returning users on refresh

**Session Type:** Bug Fix
**AI Agent:** Claude Sonnet 4.6

### Issue #017 — Signed-in users re-sent through onboarding on every refresh
- Root cause: onboarding gate in `App.jsx` trusted only `localStorage` (`jarvis_onboarded_<userId>`). When localStorage is cleared/unavailable (preview sandbox hard reload, cleared site data, different device), a returning user with a complete profile was treated as new.
- Fix: rewrote `App.jsx` — `UserProfileProvider` now wraps everything, and a new `OnboardingGate` decides Onboarding vs app based on the **DB profile** (`profile.role || profile.industry`), not localStorage. Onboarding `onComplete` now persists via `updateProfile`/`saveAiProfile` (context) so the gate flips immediately. localStorage gate removed entirely.

---

## 2026-05-30 — Bug Fixes: Stuck Brief + Request Storm (QA follow-up)

**Session Type:** Bug Fix
**AI Agent:** Claude Sonnet 4.6

### Issue #015 (Critical) — Today's Brief stuck on "Generating insights…"
- Root cause: React StrictMode double-invokes effects in dev; the `didRun` ref guard + `cancelled` flag left `generating=true` and skipped `setInsights`, so a generated+saved insight never rendered.
- Fix in `src/hooks/useInsights.js`: removed `didRun` ref; added module-level `engineInFlight` Map to dedupe the engine across double-mount; `active` flag commits state on the latest mount; lowered `MIN_FRESH` 2→1 so a single valid insight warms the cache (was causing perpetual regeneration).
- Same pattern fixed in `src/hooks/useSignals.js` (module-level `ingestInFlight` guard).

### Issue #016 (High) — Request storm on load
- Root cause: `UserProfileContext` recreated its provider value + callbacks on every `profile` change, churning all consumers and re-firing their fetch effects.
- Fix in `src/context/UserProfileContext.jsx`: added `profileRef` mirror so `updateProfile`/`boostInterest`/`recordEngagement`/`recordAction` read latest profile without depending on it; callbacks now depend on `[user]`/`[updateProfile]` only; provider value wrapped in `useMemo`.

### Verification
Console clean (no compile errors). Insight confirmed present in DB via direct query; with the lifecycle fix + MIN_FRESH=1 it now renders. Full logged-in visual re-confirm pending (preview sandbox drops session on hard reload).

---

## 2026-05-30 — Tooling: Auto Doc-Update Stop Hook

**Session Type:** Tooling / Config
**AI Agent:** Claude Sonnet 4.6

### Files Created
- `.claude/settings.json` — Stop hook that reminds Claude to update the 7 project docs at the end of every turn (uses `stop_hook_active` guard to fire once per turn, no loop). Requires `/hooks` reload or restart to activate in a fresh session.

---

## 2026-05-30 — UI Polish: Portrait Depth Colors

**Session Type:** Polish
**AI Agent:** Claude Sonnet 4.6

### Files Changed
- `src/components/Profile.jsx` — unified the Portrait Depth widget to a single blue brand palette. Removed clashing traffic-light colors (green/amber/red) and purple icon. Layer bars are now blue when populated, muted grey when empty. Fixed mismatched bar/number color thresholds.

---

## 2026-05-30 — Phase 7: Content Submission in Chat

**Session Type:** Feature Development
**AI Agent:** Claude Sonnet 4.6

### Files Changed
- `src/components/FloatingChat.jsx` — added paperclip button + content submission panel. Type selector (Article / Job Listing / Tool / Competitor / Note), paste textarea, "Interpret →" button. Formats a portrait-aware prompt and sends through existing `useAIChat` hook.

### Deferred
- Conversation persistence to Supabase, suggested questions, 30-day window compression — all need a persistent `messages` table first.

---

## 2026-05-30 — Phase 11: My Portrait Page

**Session Type:** Feature Development
**AI Agent:** Claude Sonnet 4.6

### Files Changed
- `src/components/Profile.jsx` — rewritten as My Portrait. Added Portrait Depth widget (overall score + per-layer bars + precision label + version/check-in metadata), Situational Awareness editing (recent_activity textarea + current_challenges chip list), Interest Graph widget (weighted topics), Check-in History section.
- `src/utils/profileHelpers.js` — fixed NaN% bug in `calcPortraitCompleteness` (scoreFields guard; Professional Identity scored on role+industry only).

---

## 2026-05-30 — Phase 8: Check-in System

**Session Type:** Feature Development
**AI Agent:** Claude Sonnet 4.6

### Files Created
- `supabase_migration_checkin.sql` — `last_checkin_at` + `checkin_count` on profiles
- `src/services/checkin.js` — `isCheckInDue()`, `generateCheckInQuestions()`, `processCheckInResponses()`, `completeCheckIn()`
- `src/components/CheckinCard.jsx` — 4-state conversational UI (prompt → questions → processing → done)

### Files Changed
- `src/components/MainArea.jsx` — CheckinCard shown above insights when due

### What Changed
- Cadence: first check-in 48h after onboarding, every 48h in Week 1 (first 4), then weekly
- Responses parsed into portrait updates: recent_activity, current_challenges, learning_activity, interest graph boosts

---

## 2026-05-30 — Phase 5: Advisory Engine

**Session Type:** Feature Development
**AI Agent:** Claude Sonnet 4.6

### Files Created
- `supabase_migration_insights.sql` — insights table + RLS policies
- `src/services/advisory.js` — Signal/Strategic insight generation, quality gate, priority assignment, Supabase CRUD
- `src/hooks/useInsights.js` — loads insights from DB, triggers advisory engine when stale
- `src/components/InsightCard.jsx` — PRD-compliant 4-part insight card with confidence bar, type badges, feedback + action loop

### Files Changed
- `src/components/MainArea.jsx` — "Today's Brief" section now renders real InsightCard components; 3-level fallback (real insights → AI action cards → hardcoded)

### What Changed
- Advisory engine generates Signal Insights (signal + portrait → personalized insight) and Strategic Insights (portrait alone → career guidance)
- Quality gate enforces 4 criteria: actionable (>40 chars, no generic opener), personalized (references user's role/industry), novel (not duplicate of recent insights), credible (confidence ≥ 0.3)
- Priority assigned automatically: critical (threat or ≥0.85 confidence), high (≥0.7), medium (≥0.5), low
- Insights below 0.5 confidence routed to weekly_report, not proactive_brief
- InsightCard marks insights as read on mount, tracks engagement via `recordEngagement()` and `recordAction()`
- Dismissing (👎) triggers `recordEngagement` and removes card from Today's Brief

### Still Needed Before Phase 5 is complete
- Run `supabase_migration_insights.sql` in Supabase dashboard

---

## 2026-05-30 — Phase 4: Real Signal Pipeline

**Session Type:** Feature Development
**AI Agent:** Claude Sonnet 4.6

### Files Created
- `supabase_migration_signals.sql` — `signals` table with RLS + read policy (run manually)
- `src/services/signals.js` — full pipeline: HN fetch → Reddit fetch → keyword filter → hash dedup → Groq batch classify → Supabase save + `dbSignalToUI()` mapper
- `src/hooks/useSignals.js` — loads from DB, triggers ingest when stale (<4 signals in last 6h), falls back to static

### Files Changed
- `src/components/IndustrySignals.jsx` — wired to `useSignals`, stats row shows real counts, header shows ingesting state

### What Changed
- Industry Signals now pulls real content from Hacker News (public API) and Reddit (profession-targeted subreddits)
- Keyword pre-filter runs before any LLM call — eliminates irrelevant content at zero cost
- Hash-based deduplication prevents re-processing the same story across ingest cycles
- Groq `llama-3.1-8b-instant` batch-classifies up to 10 items per call (category, impact score, novelty score, region, entities)
- Static hardcoded signals remain as immediate fallback — swap out once DB has ≥4 fresh signals
- Supabase `signals` table has RLS enabled with a public read policy for authenticated users

### Deferred
- Product Hunt, TechCrunch, GitHub Trending, Indeed/LinkedIn — require server-side (CORS blocked client-side); deferred to Supabase Edge Function in a later phase

---

## 2026-05-30 — Phase 3: Full Professional Portrait

**Session Type:** Feature Development
**AI Agent:** Claude Sonnet 4.6

### Files Changed
- `src/utils/profileHelpers.js` — added `calcPortraitCompleteness()`, `boostInterestTopic()`, `getTopInterests()`
- `src/context/UserProfileContext.jsx` — full rewrite: all 8 portrait layers, `boostInterest()`, `recordEngagement()`, `recordAction()`, portrait version tracking
- `src/services/ai.js` — `buildSystemPrompt()` rewritten with task-type-aware portrait injection (chat/signal/strategic/checkin/brief/default)
- `src/components/FloatingChat.jsx` — passes `taskType='chat'` to `buildSystemPrompt`
- `src/components/MainArea.jsx` — passes `taskType='brief'` to `buildSystemPrompt`

### Files Created
- `supabase_migration_phase3.sql` — run once in Supabase dashboard to add portrait layers 4–8 columns

### What Changed
- Professional Portrait expanded from 3 fields to all 8 layers (identity, skills, goals, interests graph, work context, situational awareness, behavioral history, pattern memory)
- Portrait version increments on every update — enables snapshot tracking for insight generation
- `buildSystemPrompt()` now selects which portrait layers to inject based on task type, reducing token usage for lightweight tasks while giving full context to strategic and chat responses
- Interest graph supports weighted topic tracking — weight boosts when user engages with related content
- Behavioral history tracks engagement by topic, insight type, and intelligence type
- Action history tracks taken / deferred / declined on insights

### App Status
✅ No console errors. App renders correctly with all changes applied.

---

## 2026-05-30 — Documentation Layer Created

**Session Type:** Planning / Documentation
**AI Agent:** Claude Sonnet 4.6 (claude-sonnet-4-6)

### Files Created
- `PROJECT_MEMORY.md` — Project overview, status, known issues, AI instructions
- `PLAN.md` — Full 12-phase MVP build sequence derived from PRD v3.0
- `ARCHITECTURE.md` — System design, data models, folder structure, AI architecture
- `DECISIONS.md` — 12 architectural decisions with rationale
- `TASKS.md` — Full task board (DONE / IN PROGRESS / TODO by phase / BACKLOG)
- `CHANGELOG.md` — This file
- `HANDOFF.md` — Session handoff for next agent

### Analysis Completed
- Read and parsed `industry_intelligence_advisor_prd_v3.docx` in full
- Audited all source files in `src/` against PRD requirements
- Identified 12 known issues / gaps between PRD and current implementation

### Key Findings Documented
- AI provider mismatch: Groq (current) vs. Anthropic Claude API (PRD-specified)
- Professional Portrait only 3/8 layers functional
- Industry Signals are 100% hardcoded static data (no real ingestion)
- No check-in system, no feedback system, no content submission
- No quality gate, no confidence scoring, no source attribution
- No autonomous agent loop

### No Code Changed This Session
All changes were documentation only. Codebase is identical to commit `a257e8c`.

---

## Pre-2026-05-30 — Initial Build (commit a257e8c)

**Commit:** `a257e8c Add full feature set: Tasks, Following, Learning Hub, Notifications, and more`

### Features Built
- Supabase Auth (email/password sign up + login)
- 5-step onboarding flow with profile persistence to Supabase
- AI onboarding analysis via Groq `llama-3.3-70b-versatile` → `aiProfile` JSON
- `UserProfileContext` — loads + saves profile and aiProfile
- `MainArea` — personalized greeting + AI briefing text + hero card + action cards
- `FloatingChat` — streaming chat with profile-aware system prompt (Groq)
- `IndustrySignals` — signal card UI with hardcoded static signal data
- `MarketPulse`, `LearningHub`, `Tasks`, `Following`, `Notifications`, `Profile`, `SettingsPage` — shell UI pages
- `Sidebar` — navigation with route links
- Dark mode / light mode toggle

**Commit:** `aed7943 first commit`
- Initial project scaffold
