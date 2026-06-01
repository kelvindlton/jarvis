# PLAN
> MVP build sequence derived from PRD v3.0 §19. Each phase must be complete before the next begins.

---

## Strategic Framing
The MVP proves one thing: **an AI advisor that understands a professional deeply can deliver guidance specific enough to change how they think and act.**

Do not scale signal infrastructure before proving guidance quality. Portrait depth comes first.

---

## Phase Status Overview

| Phase | Name | Status |
|-------|------|--------|
| 0 | Shell & Auth | ✅ Complete |
| 1 | Onboarding + First Brief | ✅ Complete (partial) |
| 2 | AI Provider Migration | 🔴 Not Started |
| 3 | Full Professional Portrait | 🔴 Not Started |
| 4 | Real Signal Pipeline | 🔴 Not Started |
| 5 | Advisory Engine (3 types + quality gate) | 🔴 Not Started |
| 6 | Proactive Brief (proper insight cards) | 🔴 Not Started |
| 7 | Conversation Layer (full portrait injection + content submission) | 🔴 Not Started |
| 8 | Check-in System | 🔴 Not Started |
| 9 | Feedback System | 🔴 Not Started |
| 10 | Trust & Transparency Layer | 🔴 Not Started |
| 11 | Portrait Page (My Portrait + completeness) | 🔴 Not Started |
| 12 | QA & Launch Prep | 🔴 Not Started |

---

## Phase 0 — Shell & Auth ✅
**Goal:** Users can sign up, log in, and reach the app.
- [x] Supabase Auth (email/password)
- [x] AuthContext + UserProfileContext
- [x] Route structure (App.jsx)
- [x] Sidebar navigation
- [x] Dark mode / light mode toggle

---

## Phase 1 — Onboarding + First Brief ✅ (partial)
**Goal:** User completes onboarding and lands on a populated first brief.

**Completed:**
- [x] 5-step onboarding (role, industry, skills, goals, interests, context)
- [x] Profile saved to Supabase `profiles` table
- [x] AI analysis at onboarding completion (`onboardingAnalysis.js`)
- [x] Personalized hero card + 2 priority actions on MainArea

**Still Needed:**
- [ ] First brief must include at least 3 advisory insights (not just 2 action cards)
- [ ] Transition screen: "Building your professional portrait... Finding what matters for [profession]..."
- [ ] Step 6 (experience level + employment type) — currently only captures 5 of PRD's specified fields

---

## Phase 2 — AI Provider Migration ⏸ DEFERRED (no paid access yet)
**Goal:** Replace Groq with Anthropic Claude API as specified in PRD §15 and §18.

**Status:** Deferred until Anthropic paid access is available. **All feature phases continue with Groq.** The `ai.js` service is abstracted so this swap will be isolated to one file when the time comes.

**When ready, tasks are:**
- [ ] Install `@anthropic-ai/sdk`
- [ ] Replace `src/services/ai.js` — rewrite `streamChat()` and `chat()` to use Anthropic SDK (server-side)
- [ ] Replace `src/services/onboardingAnalysis.js` to use Claude instead of Groq JSON mode
- [ ] Update env vars: remove `VITE_GROQ_KEY`, add server-side `ANTHROPIC_KEY` (no VITE_ prefix)
- [ ] Implement model tiering: lightweight Haiku for signal extraction/relevance, Sonnet for advisory generation
- [ ] Add prompt caching on Professional Portrait injection
- [ ] Test all existing features with new provider

**Target Models (when migrated):**
- Signal Extraction / Relevance Evaluation → `claude-haiku-4-5-20251001`
- All advisory generation + conversation → `claude-sonnet-4-6`

**Current Groq Models (active):**
- Chat / streaming → `llama-3.1-8b-instant`
- Analysis / advisory generation → `llama-3.3-70b-versatile`

---

## Phase 3 — Full Professional Portrait 🔴
**Goal:** Implement all 8 portrait layers and persist them to Supabase.

**PRD Reference:** §6

**Database Changes — `profiles` table additions:**
```sql
-- Layer 4: Interest Graph
interests_graph JSONB  -- [{topic, weight, last_updated}]

-- Layer 6: Situational Awareness
current_challenges TEXT[]
recent_activity_summary TEXT
learning_activity JSONB  -- [{topic, source, date}]

-- Layer 7: Behavioral History
engagement_history JSONB  -- {by_topic, by_insight_type, by_intelligence_type}
action_history JSONB       -- {taken[], deferred[], declined[]}

-- Layer 8: Pattern Memory
detected_patterns JSONB    -- [{pattern, confidence, first_seen, last_seen}]
pattern_summaries JSONB    -- [{text, generated_at}]

-- Portrait metadata
portrait_version INT DEFAULT 1
portrait_updated_at TIMESTAMPTZ
```

**Tasks:**
- [ ] Migrate Supabase schema with new columns
- [ ] Update `UserProfileContext` to load/save all 8 layers
- [ ] Update `buildSystemPrompt()` to inject relevant layers per task type (§15.2)
- [ ] Add portrait version tracking (increment on every update)
- [ ] Build portrait completeness calculator (returns 0–100%)

---

## Phase 4 — Real Signal Pipeline 🔴
**Goal:** Replace hardcoded signals with real ingested content from 6 curated sources.

**PRD Reference:** §8

**Sources (MVP):**
1. Hacker News (technology discourse, tool releases)
2. Product Hunt (new tool launches)
3. TechCrunch (funding, industry news)
4. GitHub Trending (rising frameworks)
5. Indeed / LinkedIn Jobs (skill demand shifts)
6. Reddit — profession-targeted subreddits

**Architecture:** Server-side only (Node.js API route or edge function). Never expose API keys to client.

**Pipeline:**
```
Raw Content
  → Rule Layer 1: Keyword Filters (domain-relevant terms)
  → Rule Layer 2: Duplicate Detection (hash-based dedup)
  → LLM: Signal Extraction (claude-haiku — is this a meaningful signal?)
  → Classification + Scoring (type, impact, novelty)
  → Signal Store (Supabase signals table)
```

**Tasks:**
- [ ] Create Supabase `signals` table (schema from PRD §8.4)
- [ ] Build RSS/API fetchers for each source (server-side)
- [ ] Implement rule-based pre-filter (keyword matching per profession)
- [ ] Implement hash-based deduplication
- [ ] LLM signal extraction prompt (Haiku — returns Signal object or null)
- [ ] Cron job / scheduled function to run pipeline (daily minimum)
- [ ] Remove all hardcoded signal data from `IndustrySignals.jsx`

---

## Phase 5 — Advisory Engine 🔴
**Goal:** Generate 3 types of advisory insights with quality gate and confidence scoring.

**PRD Reference:** §9

**3 Intelligence Types:**
1. **Signal Insights** — from external events matched to user portrait
2. **Pattern Insights** — synthesized from multiple signals/interactions over time
3. **Strategic Insights** — derived from portrait alone, no external signal required

**Quality Gate (all 4 must pass):**
- Actionable — does it tell the user exactly what to do?
- Personalized — does it reference this user's specific profile?
- Novel — is this something the user likely doesn't already know?
- Credible — is it grounded in evidence?

**Tasks:**
- [ ] Create Supabase `insights` table (schema from PRD §9.4)
- [ ] Build Signal Insight generation prompt (Sonnet — portrait + signal → insight JSON)
- [ ] Build Pattern Insight generation prompt (Sonnet — portrait + history → pattern insight)
- [ ] Build Strategic Insight generation prompt (Sonnet — full portrait → strategic insight)
- [ ] Implement quality gate as post-generation validator
- [ ] Implement confidence scoring (0.0–1.0) with display threshold logic
- [ ] Implement insight priority assignment (critical / high / medium / low)
- [ ] Implement novelty check (compare against insight history for this user)

---

## Phase 6 — Proactive Brief (Proper Insight Cards) 🔴
**Goal:** Replace current ActionCard with PRD-compliant insight cards showing all 4 required components.

**PRD Reference:** §5.1, §14.3, §14.4, §14.5

**Insight Card must show:**
- Intelligence type badge (Signal / Pattern / Strategic)
- Insight type badge (Opportunity / Skill / Threat / Directional)
- Priority indicator
- What happened (signal summary — 1 line)
- Why this matters to you (personal relevance — 1 line)
- Recommended action (specific, named, with outcome)
- Source with link + confidence score
- Feedback buttons (👍 👎 ⭐)
- Save + Read more actions

**Tasks:**
- [ ] Redesign `ActionCard.jsx` → `InsightCard.jsx` per PRD §14.4 spec
- [ ] Build `InsightDetail.jsx` (full detail view per §14.5 — collapsible reasoning)
- [ ] Update `MainArea.jsx` to render real `InsightCard` components from DB
- [ ] Implement "Today's Brief" — 2-4 insights sorted by priority, under 3 minutes to read
- [ ] Implement confidence-based delivery rules (§11.2 — low confidence → weekly only)

---

## Phase 7 — Conversation Layer 🔴
**Goal:** Full portrait injected into every chat response. Content submission added as input type.

**PRD Reference:** §10

**Tasks:**
- [ ] Update `buildSystemPrompt()` to inject full portrait for conversational responses
- [ ] Add content submission UI to chat (paste area + submission type selector)
- [ ] Build content interpretation flow (user pastes article → Sonnet interprets through portrait)
- [ ] Persist conversation history to Supabase (`messages` + `conversation_sessions` tables)
- [ ] Implement 30-day full history + LLM-generated summary compression for older sessions
- [ ] Add suggested questions in chat based on current portrait + recent signals

---

## Phase 8 — Check-in System 🔴
**Goal:** Advisor initiates structured check-ins to deepen the portrait on a regular cadence.

**PRD Reference:** §10.1, §10.2

**Tasks:**
- [ ] Build check-in scheduler (weekly/bi-weekly cadence, accelerated in Week 1)
- [ ] Build check-in prompt generator (2-3 targeted questions based on portrait gaps)
- [ ] Build check-in session UI (appears in Today's Brief when due)
- [ ] Build portrait updater from check-in responses (Sonnet — extract portrait updates)
- [ ] Connect check-in completion to next brief generation (brief references what user said)
- [ ] Show check-in prompt in check-in card on Today's Brief

---

## Phase 9 — Feedback System 🔴
**Goal:** Every insight has 3-state relevance feedback and action tracking that trains the portrait.

**PRD Reference:** §12

**Tasks:**
- [ ] Add feedback UI to `InsightCard.jsx` (👍 / 👎 / ⭐)
- [ ] Add action loop UI (✅ Action taken / 🔔 Remind later / ✗ Not interested)
- [ ] Persist feedback to `insights` table (`relevance_feedback`, `action_status` fields)
- [ ] Build feedback processor — updates portrait engagement weights
- [ ] Build portrait relevance adjuster — negative feedback triggers analysis of why evaluation failed
- [ ] Surface dismiss rate metric in admin/debug view

---

## Phase 10 — Trust & Transparency Layer 🔴
**Goal:** Every insight shows its work — source, reasoning, confidence, and portrait match.

**PRD Reference:** §11

**Tasks:**
- [ ] Source attribution on every signal-based insight (named source + direct link)
- [ ] Visual confidence indicator on every insight card
- [ ] Intelligence type label clearly visible
- [ ] Collapsible reasoning chain in insight detail view
- [ ] Portrait reference — advisor states which portrait elements informed the recommendation
- [ ] Strategic Insight special framing: "This insight is based on patterns in your profile..."

---

## Phase 11 — Portrait Page (My Portrait) 🔴
**Goal:** Users see and manage the advisor's full understanding of them.

**PRD Reference:** §14.7

**Tasks:**
- [ ] Build `MyPortrait.jsx` page (replace or extend current `Profile.jsx`)
- [ ] Visual portrait completeness score with layer-by-layer breakdown
- [ ] All 8 portrait layers visible and editable
- [ ] Long-term pattern summaries (Month 3+)
- [ ] Insight history with engagement summary
- [ ] Settings: brief frequency, check-in cadence, notification preferences

---

## Phase 12 — QA & Launch Prep 🔴
**Tasks:**
- [ ] End-to-end agent loop testing
- [ ] Portrait quality validation (manual review of 10 user portraits)
- [ ] Cost monitoring (LLM call tracking, budget alerts)
- [ ] Confidence distribution check (<20% of delivered insights in medium/low bands)
- [ ] Dismiss rate tracking setup
- [ ] Performance audit (brief generation time <10s)
- [ ] Error boundary coverage
- [ ] Launch
