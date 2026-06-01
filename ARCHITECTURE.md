# ARCHITECTURE
> System design reference. Read before touching data models, API routes, or AI services.

---

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | React + Vite | PRD specifies Next.js — migration candidate post-MVP |
| Routing | React Router v6 | |
| Styling | CSS Modules + inline styles | No Tailwind currently |
| State | React Context (UserProfileContext, AuthContext, TasksContext) | |
| Backend / DB | Supabase (PostgreSQL + Auth + Realtime) | |
| AI — Advisory | Anthropic Claude API `claude-sonnet-4-6` | **PENDING MIGRATION** — currently Groq |
| AI — Signal Extraction | Anthropic Claude `claude-haiku-4-5-20251001` | Lightweight, high-frequency tasks |
| AI Provider (current) | Groq `llama-3.3-70b-versatile` / `llama-3.1-8b-instant` | **Must be replaced** |
| Hosting | Vite dev / Vercel (planned) | |
| Cron / Agent Loop | Not yet implemented | Planned: Vercel Cron or Supabase Edge Functions |

---

## Folder Structure

```
src/
├── components/          # Page-level UI components
│   ├── MainArea.jsx         # Today's Brief (home surface) — InsightCards + CheckinCard
│   ├── InsightCard.jsx      # PRD-compliant 4-part advisory insight card (feedback + action loop)
│   ├── CheckinCard.jsx      # Conversational check-in flow (4-state)
│   ├── IndustrySignals.jsx  # Signal feed page (live HN/Reddit via useSignals)
│   ├── FloatingChat.jsx     # Conversational advisor + content submission panel
│   ├── Onboarding.jsx       # 5-step onboarding flow
│   ├── Profile.jsx          # My Portrait page — completeness, layers, situational, check-in history
│   ├── MarketPulse.jsx      # Market data page
│   ├── LearningHub.jsx      # Learning recommendations
│   ├── Tasks.jsx            # Action tracking
│   ├── Following.jsx        # Saved/followed signals
│   ├── Notifications.jsx    # Alert history
│   ├── Sidebar.jsx          # Navigation sidebar
│   ├── RightSidebar.jsx     # Contextual right panel
│   ├── ActionCard.jsx       # Legacy card — fallback only (superseded by InsightCard)
│   └── SettingsPage.jsx     # User settings
│
├── context/             # Global React state
│   ├── AuthContext.jsx       # Supabase auth session
│   ├── UserProfileContext.jsx # Professional Portrait state
│   └── TasksContext.jsx      # Task/action board state
│
├── services/            # External API integrations
│   ├── ai.js                 # Groq chat + streaming + task-type buildSystemPrompt (Claude migration deferred)
│   ├── onboardingAnalysis.js # Onboarding → aiProfile
│   ├── signals.js            # Signal pipeline: HN/Reddit fetch → filter → dedup → classify → save
│   ├── advisory.js           # Advisory engine: Signal/Strategic insights + quality gate
│   ├── checkin.js            # Check-in scheduling, question gen, portrait updater
│   └── market.js             # Market data fetching
│
├── hooks/               # Custom React hooks
│   ├── useAIChat.js          # Chat session state + streaming
│   ├── useSignals.js         # Loads signals from DB, triggers ingest when stale
│   ├── useInsights.js        # Loads insights from DB, triggers advisory engine
│   ├── useQuote.js           # useQuote / useMultiQuote / useLiveSeries (rolling live price series)
│   ├── useMarketNews.js      # Market news fetching
│   ├── usePersistedState.js  # localStorage persistence
│   └── useQuote.js           # Motivational quote
│
├── pages/               # Auth pages
│   └── AuthPage.jsx          # Login / Sign up
│
├── utils/               # Pure utility functions
│   └── profileHelpers.js     # Label maps, greeting logic, signal relevance filter
│
├── lib/
│   └── supabase.js           # Supabase client
│
├── App.jsx              # Route definitions
└── main.jsx             # React entry point
```

---

## Data Models

### `profiles` table (Supabase)
```sql
id              UUID PRIMARY KEY  -- matches auth.users.id
name            TEXT
role            TEXT              -- job title
industry        TEXT              -- 'tech' | 'finance' | 'logistics' | 'health' | 'retail'
skills          TEXT[]
goals           TEXT[]            -- 'leadership' | 'market' | 'optimization'
interests       TEXT[]
context         TEXT              -- 'Full-Time Employee' | 'Freelancer / Consultant' | 'Founder / Owner'
company         TEXT
region          TEXT
ai_profile      JSONB             -- computed at onboarding (aiProfile shape — see onboardingAnalysis.js)

-- ADDED (Phase 3) — all live
interests_graph     JSONB         -- [{topic, weight, last_updated}]
current_challenges  TEXT[]
recent_activity_summary TEXT
learning_activity   JSONB         -- [{topic, source, date}]
engagement_history  JSONB         -- {by_topic, by_insight_type, by_intelligence_type}
action_history      JSONB         -- {taken[], deferred[], declined[]}
detected_patterns   JSONB         -- [{pattern, confidence, first_seen, last_seen}]
pattern_summaries   JSONB         -- [{text, generated_at}]
portrait_version    INT DEFAULT 1
portrait_updated_at TIMESTAMPTZ
```

### `signals` table (Supabase) — LIVE (Phase 4)
```sql
id                  UUID PRIMARY KEY
title               TEXT
description         TEXT
category            TEXT    -- 'technology' | 'market' | 'skill' | 'industry' | 'community'
source              TEXT    -- named source (e.g. 'Product Hunt')
source_url          TEXT
timestamp           TIMESTAMPTZ
detected_entities   JSONB   -- [{name, type}]
industries_impacted TEXT[]
skills_impacted     TEXT[]
impact_score        FLOAT   -- 0.0–1.0
novelty_score       FLOAT   -- 0.0–1.0
submitted_by_user   BOOLEAN DEFAULT false
submitting_user_id  UUID REFERENCES profiles(id)
content_hash        TEXT    -- for deduplication
created_at          TIMESTAMPTZ DEFAULT now()
```

### `insights` table (Supabase) — LIVE (Phase 5)
```sql
id                    UUID PRIMARY KEY
user_id               UUID REFERENCES profiles(id)
generated_at          TIMESTAMPTZ
signal_id             UUID REFERENCES signals(id)  -- null for pattern/strategic
portrait_version      INT
signal_summary        TEXT
interpretation        TEXT
personal_relevance    TEXT
recommended_action    TEXT
supporting_sources    JSONB   -- [{name, url}]
reasoning_chain       TEXT
insight_type          TEXT    -- 'opportunity' | 'skill' | 'threat' | 'directional'
intelligence_type     TEXT    -- 'signal' | 'pattern' | 'strategic'
priority              TEXT    -- 'critical' | 'high' | 'medium' | 'low'
confidence_score      FLOAT   -- 0.0–1.0
delivery_format       TEXT    -- 'proactive_brief' | 'conversational' | 'weekly_report'
status                TEXT    -- 'unread' | 'read' | 'saved' | 'dismissed'
relevance_feedback    TEXT    -- null | 'relevant' | 'not_relevant' | 'very_valuable'
action_status         TEXT    -- null | 'taken' | 'remind_later' | 'not_interested'
opened_at             TIMESTAMPTZ
saved_at              TIMESTAMPTZ
feedback_at           TIMESTAMPTZ
action_updated_at     TIMESTAMPTZ
```

### `messages` table (Supabase) — PENDING (Phase 7)
```sql
id                    UUID PRIMARY KEY
user_id               UUID REFERENCES profiles(id)
session_id            UUID REFERENCES conversation_sessions(id)
role                  TEXT    -- 'user' | 'advisor'
content               TEXT
message_type          TEXT    -- 'query' | 'response' | 'checkin_question' | 'checkin_answer'
                              -- 'content_submission' | 'content_interpretation'
portrait_version_used INT
timestamp             TIMESTAMPTZ DEFAULT now()
```

### `conversation_sessions` table (Supabase) — PENDING (Phase 7)
```sql
id                          UUID PRIMARY KEY
user_id                     UUID REFERENCES profiles(id)
session_type                TEXT    -- 'direct' | 'checkin' | 'content_submission'
started_at                  TIMESTAMPTZ
ended_at                    TIMESTAMPTZ
portrait_updates_generated  JSONB   -- which layers were updated
```

---

## AI System Architecture

### Current (Groq — to be replaced)
```
Client → src/services/ai.js → Groq API
  - streamChat(): streaming completion
  - chat(): one-shot completion
  - buildSystemPrompt(): injects name, role, industry, goals (4 fields only)
```

### Target (Anthropic Claude API)
```
Client → src/services/ai.js → Anthropic SDK
  - streamChat(): streaming with claude-sonnet-4-6
  - chat(): one-shot, model-tiered by task type
  - buildSystemPrompt(portrait, taskType): injects relevant portrait layers per task

Portrait injection rules (PRD §15.2):
  - Signal insight generation:  profession, skills, goals, work_context, interest_graph
  - Strategic insight generation: full portrait (all 8 layers)
  - Conversational response:    full portrait + recent conversation history
  - Check-in processing:        full portrait + previous check-in summaries
```

### Agent Loop (Planned — Phase 12)
```
Cron Schedule (daily)
  ↓
fetch_curated_sources()       — 6 sources: HN, PH, TechCrunch, GitHub, Jobs, Reddit
  ↓
process_user_submissions()    — user-pasted content from that cycle
  ↓
extract_signals()             — rule filter → dedup → Haiku extraction → signal store
  ↓
FOR EACH USER:
  load_portrait(user_id)
  evaluate_relevance(signals, portrait)       — Haiku
  generate_signal_insights(relevant, portrait) — Sonnet
  generate_pattern_insights(portrait, history) — Sonnet
  generate_strategic_insights(portrait)        — Sonnet
  apply_quality_gate(all_insights)
  queue_delivery(passing_insights)
  ↓
check_checkin_schedule()      — queue check-ins for due users
  ↓
update_portraits(behavioral_events)
```

---

## System Layers (PRD §7.4)

| Layer | Responsibility | Current State |
|-------|---------------|---------------|
| 1. Input Layer | Curated sources + user submissions + check-ins + conversation | Partial (chat only) |
| 2. Signal Processing | Rule filtering → LLM extraction → classification | Not built |
| 3. Professional Portrait | Maintain, update, serve user portrait | Partial (3/8 layers) |
| 4. Advisory Engine | 3 intelligence types + quality gate + priority | Not built |
| 5. Conversation Layer | Direct queries + check-ins grounded in portrait | Partial (no portrait depth, no check-ins) |
| 6. Delivery Layer | Proactive briefs + conversational responses | Partial (briefs are static) |

---

## Key Architectural Decisions
> See `DECISIONS.md` for full rationale on each.

- Portrait stored as JSONB — allows schema evolution without migrations on every layer addition
- Conversation history uses sliding window (30 days full) + LLM-generated summaries for long-term compression
- Portrait injection is selective — relevant layers extracted per task type, not full object always
- Rule-based filtering before ALL LLM calls — mandatory cost control
- Client-side AI calls (Groq) will move to server-side (API routes) when migrating to Anthropic to protect keys
