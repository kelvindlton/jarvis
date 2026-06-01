# PROJECT MEMORY
> Read this file first before any work session. Update it after every significant change.

---

## Project Overview
**Jarvis** is an AI-powered Industry Intelligence Advisor — a personal professional advisor that builds a deep, evolving understanding of a user's career and proactively delivers personalized advisory insights. It is not a content feed; it is a relationship that deepens over time.

**PRD Reference:** `industry_intelligence_advisor_prd_v3.docx` (Version 3.0, located at `C:\Users\K-YAN\Documents\`)

---

## Goal
Ship an MVP that proves: *an AI advisor that understands a professional deeply can deliver guidance specific enough to change how they think and act.*

Portrait depth and guidance specificity are primary. Signal infrastructure is secondary.

---

## Success Criteria
- [ ] Users complete onboarding and receive a populated first brief
- [ ] Users return to check their brief after Day 1 (>45% Day 7 retention target)
- [ ] Users engage the conversational layer within their first week (>50%)
- [ ] At least one recommended action is acted upon per active user in Month 1
- [ ] Dismiss rate begins declining by Week 3 for users who complete check-ins
- [ ] Users describe the advisor as feeling *personalized*, not generic
- [ ] Insight dismiss rate <20% by Week 6 for active users

---

## Current Status

### Current Phase
**Core MVP Complete — QA & Polish**
All major PRD MVP features are built and wired to live data. The advisor engine (signal ingestion, 8-layer portrait, 3 intelligence types, quality gate, check-ins, feedback loop, content submission) is functional end-to-end. Remaining work is polish, persistence hardening, and the autonomous agent loop.

### Last Completed Tasks
- Phase 11 — My Portrait Page ✅ (completeness widget, per-layer bars, interest graph, situational editing, check-in history)
- Phase 7 — Content Submission in Chat ✅ (paperclip → type selector → paste → portrait-aware interpret)
- Phase 8 — Check-in System ✅ (scheduler, question generator, conversational card, portrait updater)
- Phase 5 — Advisory Engine ✅ (Signal + Strategic insights, quality gate, confidence scoring, InsightCard)
- Phase 4 — Real Signal Pipeline ✅ (HN + Reddit live, Supabase signals table)
- Phase 3 — Full Professional Portrait ✅ (8 layers, task-type prompt injection, completeness calc, version tracking)
- UI polish — unified Portrait Depth widget to single blue brand palette

### Currently Working On
- QA & polish pass

### Next Tasks (Priority Order)
1. ~~Migrate AI provider from Groq → Anthropic Claude API~~ — **DEFERRED** (no paid access yet, Groq stays)
2. Persist conversation history to Supabase (`messages` + `conversation_sessions` tables) — currently in-memory per session
3. Build autonomous Agent Loop (scheduled cron / Edge Function background processing)
4. Add suggested questions in chat based on portrait + recent signals
5. 30-day sliding window + LLM summary compression for old conversations
6. Server-side signal sources blocked by CORS (Product Hunt, TechCrunch, GitHub Trending, Jobs) via Edge Function
7. Pattern Insights (3rd intelligence type) — needs 30+ days of behavioral history to be meaningful

---

## AI Instructions
When continuing this project:

1. **Read `PROJECT_MEMORY.md` first** — always.
2. **Read `TASKS.md`** to find the current priority.
3. **Read `ARCHITECTURE.md`** to understand the system before touching code.
4. **Check `DECISIONS.md`** before proposing architectural changes — the decision may already be made.
5. **Execute work** on the current task.
6. **Update `PROJECT_MEMORY.md`** — Current Status, Last Completed, Next Tasks.
7. **Append to `CHANGELOG.md`** with what changed.
8. **Update `TASKS.md`** — move completed items, add new ones.
9. **Update `HANDOFF.md`** at the end of the session.
10. Never remove historical decisions or completed task records.
11. If unsure about previous work, read the codebase before proceeding — do not assume.

---

## Known Issues

| ID | Description | Status | Priority |
|----|-------------|--------|----------|
| 001 | AI provider is Groq (llama models), not Anthropic Claude as specified in PRD §15 | Deferred — intentional, no paid access yet | Low (for now) |
| 002 | Industry Signals hardcoded static data | ✅ Resolved — HN + Reddit live pipeline (Phase 4) | — |
| 003 | No check-in system | ✅ Resolved (Phase 8) | — |
| 004 | No feedback system | ✅ Resolved — 3-state feedback + action loop in InsightCard | — |
| 005 | Portrait only 3/8 layers | ✅ Resolved — all 8 layers (Phase 3) | — |
| 006 | No quality gate on insights | ✅ Resolved — 4-criterion gate (Phase 5) | — |
| 007 | No content submission in chat | ✅ Resolved (Phase 7) | — |
| 008 | No source attribution / confidence UI | ✅ Resolved — built into InsightCard | — |
| 009 | Chat prompt injects only 4 fields | ✅ Resolved — full portrait injection (Layers 1–7) | — |
| 010 | No autonomous agent loop — generation runs on page load, not scheduled | Pending | Medium |
| 011 | No Portrait Completeness / My Portrait page | ✅ Resolved (Phase 11) | — |
| 012 | No 3 intelligence types differentiated | Partial — Signal + Strategic live; Pattern deferred (needs history) | Low |
| 013 | Conversation history is in-memory only, lost on refresh | Pending | Medium |
| 014 | Insight generation slow on Groq free tier (~20s); has timeout + fallback | Mitigated | Low |
| 015 | Today's Brief stuck on "Generating insights…" — StrictMode + `didRun` ref guard left `generating=true`. | ✅ Resolved — `useInsights`/`useSignals` rewritten: module-level in-flight guard dedupes engine, `active` flag commits on latest mount, `MIN_FRESH` lowered to 1 | — |
| 016 | Request storm on load — duplicate `profiles`/`finnhub` fetches from context value churn. | ✅ Resolved — `UserProfileContext` value memoized, callbacks use `profileRef` and depend on `[user]`/`[updateProfile]` only | — |
| 017 | Returning signed-in users re-sent through onboarding on refresh (localStorage-only gate). | ✅ Resolved — `OnboardingGate` keys off DB profile (`role`/`industry`), localStorage gate removed (Decision 013) | — |

### QA Findings (2026-05-30 PRD test)
Verified working at data layer: signal pipeline, advisory engine + quality gate (produced valid 0.80-confidence Strategic insight), portrait persistence, completeness widget. Blocking issue is #015 — the engine works but the brief never displays its output in dev (StrictMode). Must-fix before demo.
