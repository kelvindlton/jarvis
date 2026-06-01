# TASKS
> Current sprint board. Update this after every work session.
> Format: `- [ ] Task` for todo, `- [x] Task` for done, `- [~] Task` for in progress.

---

## DONE

### Shell & Auth
- [x] Supabase project setup + auth configuration
- [x] `AuthContext.jsx` — session management
- [x] `AuthPage.jsx` — login / sign up UI
- [x] Route structure in `App.jsx`
- [x] Sidebar navigation with all routes
- [x] Dark mode / light mode toggle

### Onboarding
- [x] 5-step onboarding flow (Onboarding.jsx)
  - [x] Step 1: Role + Industry
  - [x] Step 2: Skills multi-select
  - [x] Step 3: Goals selection
  - [x] Step 4: Interests multi-select
  - [x] Step 5: Work context
  - [x] Step 6: Loading / "agent running" animation → calls onComplete(formData)
- [x] Profile saved to Supabase `profiles` table on onboarding completion
- [x] `onboardingAnalysis.js` — Groq JSON mode → `aiProfile` object
- [x] `UserProfileContext.jsx` — loads profile + aiProfile from Supabase on login

### Home (Today's Brief — partial)
- [x] `MainArea.jsx` — personalized greeting + AI briefing text
- [x] Hero card with AI-personalized badge/title/body
- [x] 2 priority action cards (AI-generated or hardcoded fallback)
- [x] `ActionCard.jsx` — reusable card component

### Conversational Layer (partial)
- [x] `FloatingChat.jsx` — chat bubble + conversation UI
- [x] `useAIChat.js` — streaming chat hook
- [x] Profile-aware system prompt injection (4 fields: name, role, industry, goals)

### Signal Feed (partial — hardcoded)
- [x] `IndustrySignals.jsx` — signal card UI with detail drawer
- [x] Signal filtering by category and region
- [x] Signal detail view (analysis scores, timeline, source links)
- [x] Floating chat on signal page with page context injection

### Other Pages (shell UI only)
- [x] `MarketPulse.jsx` — market data display
- [x] `LearningHub.jsx` — learning recommendations
- [x] `Tasks.jsx` — action/task board
- [x] `Following.jsx` — saved signals
- [x] `Notifications.jsx` — alert history
- [x] `Profile.jsx` — basic profile editor
- [x] `SettingsPage.jsx` — settings page

### Documentation
- [x] `PROJECT_MEMORY.md`
- [x] `PLAN.md`
- [x] `ARCHITECTURE.md`
- [x] `DECISIONS.md`
- [x] `TASKS.md`
- [x] `CHANGELOG.md`
- [x] `HANDOFF.md`

---

## IN PROGRESS

*(nothing currently in active development — documentation session)*

---

## ⏸ DEFERRED — Phase 2: AI Provider Migration (blocked on Anthropic paid access)
> Skip this phase for now. Continue building all features with Groq. Revisit when Anthropic billing is set up.

- [ ] Install `@anthropic-ai/sdk`
- [ ] Create server-side API route for chat (protect key)
- [ ] Rewrite `src/services/ai.js` — `streamChat()` + `chat()` using Anthropic SDK
- [ ] Rewrite `src/services/onboardingAnalysis.js` using Claude
- [ ] Add `taskType` parameter to `buildSystemPrompt()` for selective portrait injection
- [ ] Add prompt caching on portrait injection (stable context = cache hit)
- [ ] Update `.env` — remove `VITE_GROQ_KEY`, add server-side `ANTHROPIC_KEY`
- [ ] Test: onboarding analysis still produces valid `aiProfile`
- [ ] Test: chat streaming still works in FloatingChat

---

## DONE — Phase 3: Full Professional Portrait

- [x] Supabase migration SQL written → `supabase_migration_phase3.sql` (run manually in dashboard)
- [x] Update `UserProfileContext` to load/save all 8 layers + `boostInterest`, `recordEngagement`, `recordAction` helpers
- [x] Update `buildSystemPrompt()` — task-type-aware portrait injection (chat/signal/strategic/checkin/brief/default)
- [x] Build portrait completeness calculator → `calcPortraitCompleteness()` in `profileHelpers.js`
- [x] Add portrait version tracking (increments on every `updateProfile()` call)
- [x] Add interest graph helpers → `boostInterestTopic()`, `getTopInterests()` in `profileHelpers.js`
- [x] Update `FloatingChat` to use `taskType='chat'` (injects Layers 1–7)
- [x] Update `MainArea` briefing to use `taskType='brief'`

---

## DONE — Phase 4: Real Signal Pipeline

- [x] Create Supabase `signals` table → `supabase_migration_signals.sql`
- [x] Build Hacker News fetcher (public API, CORS-friendly)
- [x] Build Reddit fetcher — industry-targeted subreddits (CORS-friendly)
- [x] Implement keyword pre-filter (5 category keyword lists)
- [x] Implement hash-based duplicate detection (`content_hash` UNIQUE column)
- [x] Build Groq batch classifier (llama-3.1-8b-instant, returns Signal objects)
- [x] `src/services/signals.js` — full pipeline: fetch → filter → dedup → classify → save
- [x] `src/hooks/useSignals.js` — loads from DB, triggers ingest when stale, falls back to static
- [x] `IndustrySignals.jsx` — wired to useSignals, stats row shows real counts, ingesting indicator
- [ ] Product Hunt, TechCrunch, GitHub Trending, Indeed/LinkedIn — deferred to server-side (need Edge Function for CORS)

---

## DONE — Phase 5: Advisory Engine

- [x] `supabase_migration_insights.sql` — insights table with RLS (3 policies: select/update/insert own rows)
- [x] `src/services/advisory.js` — Signal + Strategic insight generation, quality gate, priority assignment, DB load/save/update
- [x] `src/hooks/useInsights.js` — loads from DB, triggers engine when stale, sorted by priority
- [x] `src/components/InsightCard.jsx` — PRD §14.4 compliant: 4-part structure, confidence bar, intelligence type badge, feedback (👍/👎/⭐), action loop (✅/🔔/✗), expand/collapse reasoning
- [x] `MainArea.jsx` — Today's Brief section replaced with real InsightCards, fallback chain maintained

## TODO — Phase 5: Advisory Engine (archived)

- [ ] Create Supabase `insights` table (schema per ARCHITECTURE.md)
- [ ] Build Signal Insight generation prompt (Sonnet + portrait + signal → insight JSON)
- [ ] Build Pattern Insight generation prompt (Sonnet + portrait + history → insight JSON)
- [ ] Build Strategic Insight generation prompt (Sonnet + full portrait → insight JSON)
- [ ] Implement quality gate (4-criterion validator — actionable, personalized, novel, credible)
- [ ] Implement novelty check (compare against user's insight history)
- [ ] Implement confidence scoring + priority assignment
- [ ] Implement confidence threshold discard (< 0.3 = discard)
- [ ] Gate Strategic Insights until portrait reaches minimum depth

---

## TODO — Phase 6: Proper Insight Cards

- [ ] Build `InsightCard.jsx` per PRD §14.4 spec (4-part structure + type badges + confidence)
- [ ] Build `InsightDetail.jsx` — full detail view with collapsible reasoning chain
- [ ] Update `MainArea.jsx` — fetch real insights from DB for Today's Brief
- [ ] Implement brief sort by priority (critical → high → medium → low)
- [ ] Implement confidence-based delivery routing (low confidence → weekly report only)
- [ ] Replace `ActionCard.jsx` usage with `InsightCard.jsx` across all pages

---

## DONE — Phase 7: Conversation Layer (partial)

- [x] `buildSystemPrompt()` injects full portrait (Layers 1–7) for `taskType='chat'`
- [x] Content submission panel added to `FloatingChat.jsx` — paperclip button, type selector (Article/Job Listing/Tool/Competitor/Note), paste textarea, Interpret → button
- [x] Submission formats a portrait-aware prompt and sends through existing `useAIChat` hook
- [ ] Persist conversation history to Supabase — deferred (currently in-memory per session)
- [ ] Suggested questions based on portrait + signals — deferred
- [ ] 30-day sliding window + summary compression — deferred (needs persistent history first)

---

## DONE — Phase 8: Check-in System

- [x] `supabase_migration_checkin.sql` — adds `last_checkin_at` + `checkin_count` to profiles
- [x] `src/services/checkin.js` — `isCheckInDue()`, `generateCheckInQuestions()`, `processCheckInResponses()`, `completeCheckIn()`
- [x] `src/components/CheckinCard.jsx` — 4-state conversational UI (prompt → questions → processing → done)
- [x] `MainArea.jsx` — CheckinCard appears above insights when `isCheckInDue(profile)` is true
- [x] Cadence: first check-in after 48h, then every 48h in Week 1 (first 4 check-ins), then weekly
- [x] Portrait updater: extracts recent_activity, current_challenges, learning_activity, interests_boost from responses

---

## TODO — Phase 9: Feedback System

- [ ] Add feedback buttons to `InsightCard.jsx` (👍 / 👎 / ⭐)
- [ ] Add action loop buttons (✅ / 🔔 / ✗)
- [ ] Persist feedback to `insights` table
- [ ] Build feedback processor — update portrait engagement weights from feedback
- [ ] Build relevance failure analyzer (negative feedback → pattern analysis)

---

## TODO — Phase 10: Trust & Transparency

- [ ] Source attribution on every signal insight (named source + link)
- [ ] Visual confidence indicator on every card
- [ ] Intelligence type label (Signal / Pattern / Strategic)
- [ ] Collapsible reasoning chain in detail view
- [ ] Portrait reference display — "This recommendation is based on your [goal/skill/context]"
- [ ] Special framing for Strategic Insights ("Based on patterns in your profile...")

---

## DONE — Phase 11: My Portrait Page

- [x] `Profile.jsx` rewritten — My Portrait integrated into existing profile page
- [x] Portrait Depth widget — overall score, per-layer progress bars, insight precision label
- [x] Portrait metadata — version, check-in count, last updated date
- [x] Situational Awareness section — editable recent_activity textarea + current_challenges chip list
- [x] Interest Graph widget — shows weighted topics from behavioral data (falls back to seeded interests)
- [x] Check-in History section — completed count, last date, next cadence
- [x] NaN% bug fixed in `calcPortraitCompleteness` — scoreFields guard added

---

## TODO — Phase 12: QA & Launch

- [ ] End-to-end agent loop test with real user data
- [ ] Portrait quality review (manual — 10 portraits)
- [ ] Cost monitoring setup (LLM call tracking, daily budget alert)
- [ ] Performance benchmark (brief generation < 10s)
- [ ] Error boundary on all major page components
- [ ] Dismiss rate dashboard (admin view)
- [ ] Launch

---

## BACKLOG (Post-MVP)

- [ ] Weekly intelligence report (requires 30+ days insight history)
- [ ] Long-term pattern summaries (Month 3+)
- [ ] Mobile app (web-first validation first)
- [ ] Push notifications (email first)
- [ ] Advanced signal clustering
- [ ] LinkedIn / GitHub profile integration
- [ ] Expanded source list (beyond 6 curated)
- [ ] Migrate frontend from Vite → Next.js (Decision 009)
