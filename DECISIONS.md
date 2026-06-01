# DECISIONS LOG
> Append only. Never remove or edit past decisions. Add new entries at the bottom.

---

## 2026-05-30

### Decision 001: MVP scope = Personal Advisor, not Signal Platform
**Decision:** The MVP is the personal advisor. Signal infrastructure is a supporting input layer, not the core system.
**Reason:** PRD v3.0 explicitly reframes previous versions. The critical insight: deeper user understanding → better advice. A system that knows the user extremely well can generate powerful guidance from 20 signals/day. Signal volume is not the moat — portrait depth is.
**Implication:** Do not over-engineer the signal pipeline. Six curated sources + user submissions is sufficient for MVP. Build the portrait engine first.

---

### Decision 002: Use Supabase for database and auth
**Decision:** Supabase (PostgreSQL + Auth + Realtime) as the backend.
**Reason:** Provides managed Postgres, auth, and row-level security out of the box. Faster to launch than a custom Node.js + Express + PostgreSQL setup. PRD specifies PostgreSQL — Supabase fulfills that requirement.
**Implication:** API routes and server-side logic run via Supabase Edge Functions or a separate backend service (Railway) for heavier processing (agent loop, signal ingestion).

---

### Decision 003: Professional Portrait stored as JSONB, not separate tables
**Decision:** Portrait layers 4–8 (interests graph, situational, behavioral, patterns) stored as JSONB columns in the `profiles` table rather than separate normalized tables.
**Reason:** Portrait schema will evolve frequently during early product development. JSONB allows adding new fields without migrations. Portrait is always read/written as a whole unit per user — there is no query need for normalized columns. PRD §18 explicitly recommends JSONB for portrait storage.
**Implication:** Do not attempt to normalize behavioral history or pattern data. Keep portrait updates as atomic upserts.

---

### Decision 004: Conversation history uses sliding window + summary compression
**Decision:** Full conversation history stored for 30 days. Older conversations compressed to LLM-generated summaries and stored as portrait updates (not raw messages).
**Reason:** Context window management for long-running advisor relationships. PRD §10.3 specifies this exact pattern. Raw message storage beyond 30 days creates unbounded context growth.
**Implication:** Build a scheduled job that runs weekly to compress messages older than 30 days into portrait Layer 6 (Situational Awareness) and Layer 8 (Long-Term Patterns).

---

### Decision 005: Portrait injection is selective by task type
**Decision:** Do not inject the full portrait into every LLM prompt. Select relevant layers per task type.
**Reason:** Token cost control + focus. A signal insight prompt doesn't need the full behavioral history. Only strategic insight and conversational response prompts receive the full portrait.
**Implication:** `buildSystemPrompt()` must accept a `taskType` parameter and select layers accordingly (see ARCHITECTURE.md §AI System Architecture for the injection rules).

---

### Decision 006: Rule-based pre-filtering before every LLM call — mandatory
**Decision:** No content reaches an LLM without first passing keyword filters and duplicate detection.
**Reason:** Cost control. Raw RSS feeds contain large volumes of irrelevant content. Filtering before LLM calls eliminates the majority of content before any inference cost is incurred. PRD §8.3 mandates this as Day 1 architecture.
**Implication:** Every signal ingestion path must include: keyword filter → hash dedup → LLM extraction. This order is non-negotiable. Never call the LLM on unfiltered content.

---

### Decision 007: AI provider target is Anthropic Claude, not Groq — DEFERRED until paid access
**Decision:** The long-term target is Anthropic Claude API (`claude-sonnet-4-6` for advisory, `claude-haiku-4-5-20251001` for signal extraction) as specified in PRD §15 and §18. However, **Groq remains the active provider until Anthropic paid access is available.**
**Reason:** Groq provides free-tier access sufficient for building and validating all product logic. All architecture, prompts, and system design will be built Groq-first, then swapped to Claude with minimal changes when the budget allows. The AI provider is intentionally abstracted in `src/services/ai.js` so the swap is a single-file change.
**Implication:** Do not block any feature work on this migration. Build everything with Groq. Keep `VITE_GROQ_KEY` in `.env`. When Anthropic access is available, see Decision 008 for the swap steps.

---

### Decision 008: Client-side AI calls acceptable for Groq; must move server-side for Anthropic
**Decision:** Calling Groq directly from the browser (`src/services/ai.js`) is acceptable while Groq is the active provider. When Anthropic is eventually adopted, all LLM calls must move to server-side routes.
**Reason:** Groq's free-tier key has low stakes if exposed — no billing risk. Anthropic keys carry billing risk and must never be client-side. For now, keep the current client-side Groq pattern to avoid unnecessary complexity.
**Implication:** When the Anthropic migration eventually happens: create a server-side endpoint (`/api/chat`), move all `fetch()` calls from `ai.js` to that route, set `ANTHROPIC_KEY` as a server-only env var (no `VITE_` prefix), and remove `VITE_GROQ_KEY`.

---

### Decision 009: Use React + Vite for now, evaluate Next.js post-MVP
**Decision:** Continue with React + Vite for the MVP build. Do not migrate to Next.js until after first user validation.
**Reason:** PRD §18 specifies Next.js, but the codebase was started with Vite. A framework migration mid-build would be disruptive with no user validation to justify it. Vite can deploy to Vercel identically to Next.js for the MVP.
**Implication:** This decision should be revisited after the first cohort of users. Server-side rendering, API routes, and cron jobs become easier with Next.js at scale — but they can be approximated with Supabase Edge Functions in the interim.

---

### Decision 010: Insight confidence threshold — discard below 0.3
**Decision:** Insights with confidence score below 0.3 are discarded and never delivered to users.
**Reason:** PRD §11.2 specifies this threshold. Delivering low-confidence insights damages trust and increases dismiss rate, making the feedback signal noisier. Better to deliver 2 high-confidence insights than 5 mixed-confidence ones.
**Implication:** Quality gate must enforce the 0.3 floor. Build this into the advisory engine before enabling proactive brief delivery.

---

### Decision 011: Strategic Insights gated until portrait reaches minimum depth
**Decision:** Strategic Insights (derived from portrait alone) are not generated until the portrait reaches a minimum depth threshold (estimated: Layers 1–5 complete + at least 1 check-in completed).
**Reason:** PRD §20.1 mitigation strategy. Strategic insights with a shallow portrait produce generic guidance and undermine trust. The advisor must have enough known context before reasoning from the portrait alone.
**Implication:** Check portrait completeness score before each advisory cycle. Skip strategic insight generation if below threshold.

---

### Decision 013: Onboarding gate keys off the DB profile, not localStorage
**Decision:** Whether to show onboarding is determined by the persisted profile (`profile.role || profile.industry` from Supabase), not a `localStorage` flag.
**Reason:** localStorage is per-device and clearable — it falsely re-triggered onboarding for returning users on refresh / new device / cleared site data. The profile row is the real record of whether a user has onboarded.
**Implication:** `App.jsx` wraps everything in `UserProfileProvider`; an `OnboardingGate` reads the loaded profile. Onboarding completion persists through `updateProfile`/`saveAiProfile` so the gate flips without a reload.

---

### Decision 012: Check-in cadence accelerated in Week 1
**Decision:** Check-in frequency is accelerated during the first two weeks (every 48–72 hours vs. weekly thereafter).
**Reason:** PRD §20.4 mitigation. Early dismiss rates of 40–50% are expected (onboarding data only). Accelerated check-ins build portrait depth faster, which is the primary driver of improving precision. Users must be set up for success before they churn.
**Implication:** Check-in scheduler logic needs a `week_number` parameter that adjusts cadence. Do not apply flat weekly cadence from Day 1.
