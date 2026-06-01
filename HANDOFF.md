# HANDOFF
> Written at the end of every session for the next agent or developer.
> Update the "Last Session" section each time. Keep history below it.

---

## Last Session

**Agent:** Claude Sonnet 4.6 (`claude-sonnet-4-6`)
**Date:** 2026-05-30
**Session Type:** QA test + critical bug fixes

### What Was Accomplished
- Fixed **#017**: onboarding shown to returning users on refresh — `App.jsx` now gates on DB profile via `OnboardingGate`, not localStorage (Decision 013).
- Ran a full PRD QA pass against the live app (logged in as Kelvin).
- Found + fixed **#015 (Critical)**: Today's Brief stuck on "Generating insights…" — StrictMode + `didRun` guard left `generating` stuck. Rewrote `useInsights.js` and `useSignals.js` with module-level in-flight guards, `active`-flag state commits, and `MIN_FRESH` 2→1.
- Found + fixed **#016 (High)**: load-time request storm — memoized `UserProfileContext` value + `profileRef` callbacks.
- Confirmed engine/quality-gate work: a valid Strategic insight (0.80 confidence) was generated + saved.

### What Needs To Be Done Next
- **Visual re-confirm**: load Command Center while logged in and verify the brief renders the insight card (couldn't re-confirm in preview sandbox — it drops the Supabase session on hard reload).
- Then resume the PROJECT_MEMORY "Next Tasks" backlog (conversation persistence, agent loop).

### Important Context
- Pattern lesson: don't use a `useRef` "run once" guard for async effects under StrictMode — it leaves loading flags stuck. Use a module-level in-flight Map + an `active` flag instead. Both insight + signal hooks now follow this.

---

## Prior Session — Feature Development — Phases 4, 5, 8, 11, 7 + UI polish

### What Was Accomplished (cumulative across the build sprint)
- **Phase 4 — Signal Pipeline:** `src/services/signals.js` (HN + Reddit fetch → keyword filter → hash dedup → Groq classify → Supabase), `src/hooks/useSignals.js`, wired into `IndustrySignals.jsx`. `signals` table + RLS read policy.
- **Phase 5 — Advisory Engine:** `src/services/advisory.js` (Signal + Strategic insights, 4-criterion quality gate, confidence/priority), `src/hooks/useInsights.js`, `src/components/InsightCard.jsx` (4-part card, feedback, action loop). `insights` table + RLS.
- **Phase 8 — Check-ins:** `src/services/checkin.js` (scheduler, question gen, portrait updater), `src/components/CheckinCard.jsx`, wired into `MainArea`. `last_checkin_at` + `checkin_count` columns.
- **Phase 11 — My Portrait:** `Profile.jsx` rewritten — Portrait Depth widget, per-layer bars, interest graph, situational editing, check-in history.
- **Phase 7 — Content Submission:** paperclip + submission panel in `FloatingChat.jsx` (Article/Job/Tool/Competitor/Note types → portrait-aware interpret).
- **UI polish:** unified Portrait Depth widget to a single blue brand palette (removed clashing traffic-light colors).

### Migrations — ALL RUN by user ✅
`supabase_migration_phase3.sql`, `_signals.sql`, `_insights.sql`, `_checkin.sql` — all confirmed applied.

### What Needs To Be Done Next
Core MVP is complete. Remaining work (see PROJECT_MEMORY "Next Tasks"):
1. Persist conversation history to Supabase (`messages` + `conversation_sessions`) — currently in-memory, lost on refresh
2. Autonomous Agent Loop (scheduled cron / Edge Function) — generation currently runs on page load
3. Suggested questions in chat based on portrait + signals
4. Server-side signal sources (Product Hunt, TechCrunch, GitHub, Jobs) via Edge Function — blocked by CORS client-side
5. Pattern Insights (3rd intelligence type) — needs 30+ days of behavioral history

### Important Context
- **Provider is Groq, not Anthropic** (Decision 007 — deferred until paid access). `ai.js` is abstracted so the swap is one file.
- `buildSystemPrompt(profile, pageContext, taskType)` — taskType selects which portrait layers inject. Default = Layers 1–3 only.
- `useUserProfile()` exposes `boostInterest()`, `recordEngagement()`, `recordAction()` — already wired into InsightCard.
- Insight generation is slow on Groq free tier (~20s) — has a 20s per-call timeout + 30s hook safety timer + fallback to onboarding action cards.

---

## Session History

| Date | Agent | Type | Summary |
|------|-------|------|---------|
| 2026-05-30 | Claude Sonnet 4.6 | Development | Phases 4, 5, 8, 11, 7 + UI polish — core MVP complete |
| 2026-05-30 | Claude Sonnet 4.6 | Development | Phase 3 complete — full 8-layer portrait, task-type prompt injection, completeness calculator |
| 2026-05-30 | Claude Sonnet 4.6 | Documentation | PRD audit + full documentation layer created. No code changes. |
| Pre-2026-05-30 | Unknown | Development | Initial build: auth, onboarding, profile, chat, signal UI shell, all page shells |

---

## Previous Last Session

**Agent:** Claude Sonnet 4.6 (`claude-sonnet-4-6`)
**Date:** 2026-05-30
**Session Type:** Documentation / Planning

### What Was Accomplished
1. Read the full PRD (`industry_intelligence_advisor_prd_v3.docx`, Version 3.0) end-to-end
2. Audited the entire codebase against PRD requirements
3. Identified and documented 12 gaps between the PRD and current implementation
4. Created the full documentation layer:
   - `PROJECT_MEMORY.md` — status, issues, AI instructions
   - `PLAN.md` — 12-phase build sequence with task checklists
   - `ARCHITECTURE.md` — data models, folder structure, AI system design
   - `DECISIONS.md` — 12 architectural decisions with rationale
   - `TASKS.md` — full sprint board (DONE / TODO by phase / BACKLOG)
   - `CHANGELOG.md` — change history
   - `HANDOFF.md` — this file

### No Code Was Changed
The codebase is unchanged from commit `a257e8c`. All work this session was documentation and analysis only.

### What Needs To Be Done Next

**Immediate Priority — Phase 3: Full Professional Portrait**

Phase 2 (Anthropic migration) is deferred — no paid API access yet. Groq stays. Skip straight to Phase 3.

**Exact Next Actions:**
1. Open Supabase dashboard → SQL editor → add the Phase 3 columns to `profiles` table (schema in ARCHITECTURE.md §`profiles` table)
2. Update `UserProfileContext.jsx` to load and save all 8 portrait layers
3. Update `buildSystemPrompt()` in `src/services/ai.js` to accept a `taskType` param and inject the right portrait layers per task type (see ARCHITECTURE.md §Portrait injection rules)
4. Build `portraitCompleteness()` utility function — returns 0–100% score + per-layer breakdown
5. Add portrait version tracking (increment `portrait_version` on every update)

**After Phase 3, move to Phase 4 (Real Signal Pipeline) per PLAN.md.**

### Important Context for Next Agent

**Read these files first, in this order:**
1. `PROJECT_MEMORY.md` — current status overview
2. `PLAN.md` — the phase you're working in, with checklist
3. `ARCHITECTURE.md` — data models and AI system design
4. `DECISIONS.md` — do not re-litigate already-made decisions

**Critical things to know before touching code:**
- The `ai.js` service currently calls Groq directly from the browser. This works for now but is a security issue for production. All LLM calls must move server-side before the Anthropic migration.
- `IndustrySignals.jsx` contains hundreds of lines of hardcoded static signal data. Do not attempt to "clean it up" — the correct action is to replace it with a real DB query (Phase 4). Leave it alone until then.
- `UserProfileContext.jsx` is the source of truth for the user's profile in memory. Any changes to portrait structure must flow through here.
- The `aiProfile` object (stored in `profiles.ai_profile`) is computed once at onboarding and used for hero card personalization. It is separate from the evolving Professional Portrait — it's a one-time onboarding snapshot, not the live portrait.
- Supabase RLS (Row Level Security) is assumed to be configured. Always use the authenticated Supabase client for user data operations.
- The PRD document at `C:\Users\K-YAN\Documents\industry_intelligence_advisor_prd_v3.docx` is the authoritative specification. When in doubt, read it.

---

## Session History

| Date | Agent | Type | Summary |
|------|-------|------|---------|
| 2026-05-30 | Claude Sonnet 4.6 | Documentation | PRD audit + full documentation layer created. No code changes. |
| Pre-2026-05-30 | Unknown | Development | Initial build: auth, onboarding, profile, chat, signal UI shell, all page shells |
