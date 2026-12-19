# TokenPilot — Product Requirements Document (PRD)

**Document Version:** 0.2.0 (Phase 0 Revised — Aligned with Assignment PDF, Pending Approval)  
**Last Updated:** 2026-12-19  
**Source of Truth:** Meterline Round 1 Take-Home Assignment PDF (*"Web Development Intern Assignment — LLM Cost Optimizer"*)  
**Budget Constraint:** Strictly ₹0 (no paid AI APIs, hosting, databases, domains, or email plans)  
**Key Principle:** **Separate implementation from deployment.** All assignment-required Meterline monetization, lead capture, email delivery, GTM, unit economics, and metrics capabilities are preserved in the architecture, code, and documentation — while commercial/lead-collection features stay **disabled via feature flags** in the personal, non-commercial Vercel Hobby prototype.

---

## 1. Product Vision & Business Context

**TokenPilot** is a free, transparent AI/LLM cost optimization web application built as both:
1. A genuinely useful engineering tool for developers, founders, and CTOs to analyze their LLM API spend and discover defensible savings opportunities (no login required, email requested only *after* viewing results).
2. A **lead-generation asset for Meterline** (a fictional company created for the assignment that sells committed-use LLM API capacity at a discount and runs a routing gateway sending each request to the cheapest model that can handle it).

### Meterline Guardrails & Separation of Implementation vs. Deployment
- Preserve Meterline in the product concept, cost engine, results dashboard, GTM, unit economics, and metrics docs.
- Treat the proposed **20% flat committed-capacity discount** as an **illustrative, configurable assumption**, clearly labeled: *"Illustrative 20% off list price (Meterline committed-capacity assumption — eligibility and actual discount must be confirmed)."*
- **Do not** invent customer results, real SLAs, contractual guarantees, or non-existent Meterline pricing.
- **High-savings threshold (PDF):** When **savings exceed `$1,000/month`**, surface Meterline prominently as a way to capture additional savings.
- **Low-savings threshold (PDF):** When **savings are under `$50/month`** (or already efficient), state so honestly without inventing savings, and offer a *"tell me when prices drop for my stack"* signup path (feature-flagged on Hobby).
- **Non-commercial Vercel Hobby separation:** While the Meterline CTA, lead-capture UI/API, `leads` DB migration, and transactional email adapter are **implemented behind feature flags**, live lead collection, `leads` table writes, transactional emails, and real sales conversion flows are **disabled (`false`) on the Vercel Hobby deployment**. No real personal information or sales leads are collected through Hobby.

---

## 2. Target Users & Primary User Journey

Target users include founders, CTOs, engineering leads, and developers paying for LLM APIs (detailed persona & buying-trigger specificity will live in `GTM.md`).

### End-to-End Flow (PDF)
1. Visitor arrives cold from a tweet, newsletter, or Hacker News.
2. Visitor describes their LLM workload manually (multi-line) **or** via the optional plain-English intake textbox.
3. App validates inputs, runs the deterministic cost engine, and renders an instant results page (current monthly spend, optimized monthly spend, annual savings, per-line breakdown, top 3 model options per line, lever contribution chart).
4. **No login required.** After seeing results:
   - High-savings users (`> $1,000/month` savings) see the prominent Meterline committed-capacity scenario & CTA.
   - Low-savings users (`< $50/month` savings) see an honest efficiency message and optional price-drop alert signup hook.
   - Users can save/share their report via a **unique public URL** (`/r/[publicId]`) with a **dynamically generated Open Graph image** (showing the savings figure + Twitter/X card tags) and with email/company name stripped.
   - **Lead capture & transactional email** (implemented behind feature flags; **disabled on Vercel Hobby**, enabled only on commercially eligible hosting).

---

## 3. Feature Flags & Implementation vs. Deployment Status Matrix

To avoid ever silently marking a disabled feature as "complete," every requirement tracks **Code Status**, **Hobby Deployment Status**, and **Commercial Hosting Status**:

| Feature | PDF Req | Code Status | Vercel Hobby Prototype | Commercially Eligible Host |
| :--- | :--- | :--- | :--- | :--- |
| Multi-line workload input (≥6 providers × 3 tiers, reload persistence) | MVP #1 | Planned (Phase 3/5) | **Enabled** | Enabled |
| Plain-English AI intake + schema validation + review + fallback + `PROMPTS.md` | MVP #2 | Planned (Phase 4) | **Optional / Local Ollama Only** (`$0` external LLM budget; `ENABLE_AI_INTAKE=false` in prod) | Optional (operator-funded) |
| Deterministic cost engine (6 levers, no double-counting, 20% Meterline scenario) | MVP #3 | Planned (Phase 6) | **Enabled** | Enabled |
| Results dashboard (KPIs, top 3 options, lever chart, `>$1,000` & `<$50` states) | MVP #4 | Planned (Phase 7) | **Enabled** (promo CTA OFF; math scenario visible) | Enabled |
| Public shareable report URL + dynamic OG image + PII stripping | MVP #6 | Planned (Phase 8/9) | **Enabled** | Enabled |
| Report download, print & copy summary (offline/no-DB safe) | Core UX | Planned (Phase 9) | **Enabled** | Enabled |
| Meterline committed-capacity 20% illustrative scenario | MVP #3/#4 | Planned (Phase 6/7) | **Enabled** (clearly labeled illustrative math only) | Enabled |
| Meterline promotional CTA (`>$1,000/mo` savings) | MVP #4 | Planned (Phase 7) | **DISABLED** (`ENABLE_METERLINE_CTA=false`) | Enabled (live conversion) |
| Lead capture form & API (email, optional company, role, spend band) | MVP #5 | Planned (Phase 8) | **DISABLED** (`ENABLE_LEAD_CAPTURE=false`) | Enabled after flag flip |
| `leads` PostgreSQL table & RLS migration | MVP #5 | Planned (Phase 8) | **Migration authored; NOT active/written on Hobby** | Applied & active |
| Transactional email adapter (Resend free tier) | MVP #5 | Planned (Phase 8/9) | **DISABLED** (`ENABLE_TRANSACTIONAL_EMAIL=false`) | Enabled with verified domain |
| Abuse protection (IP rate limit, input caps, strict `$0` external LLM policy) | MVP #5 | Planned (Phase 4/8/10) | **Enabled** (best-effort in-memory on serverless) | Enabled (+ distributed store at scale) |
| `CUSTOMER_CONVERSATIONS.md` (3 real interviews) | Deliverable | **Pending User Input** | N/A (doc — never AI-fabricated) | N/A |
| Bonus features (spot-check, CSV import, price alerts, widget, launch post) | Bonus | **Deferred** (post-MVP only) | Deferred | Deferred |

---

## 4. Exact MVP Requirements (All 6 from Assignment PDF)

### MVP 1 — Workload Input
- Support current models from **at least 6 providers**, with **flagship, mid-tier, and smallest model** for each (≥18 models total):
  1. **OpenAI**
  2. **Anthropic**
  3. **Google (Gemini)**
  4. **Mistral**
  5. **DeepSeek**
  6. **Hosted open-weight provider** (e.g., Llama on Groq or Together AI)
- Multi-line workload support (add, edit, duplicate, delete with confirmation, review).
- Per-line fields:
  - Workload line label (optional helper name)
  - Current provider & model
  - Requests per month
  - Average input tokens & average output tokens per request
  - Task type: `chat`, `classification/extraction`, `summarisation`, `code generation`, `RAG/Q&A`, `agentic/multi-step`
  - Quality requirement: `"must stay frontier"`, `"good enough is fine"`, `"cheapest that works"`
  - Repeated prefix share (`%`) — for prompt caching math
  - Share of requests that can wait up to 24 hours (`%`) — for batch pricing math
- **Form state must persist across page reloads** (`localStorage`).

### MVP 2 — Plain-English Intake (Required AI Feature)
- Plain-English textarea where users describe workloads naturally (e.g., *"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."*).
- Uses an LLM behind a **server-side route handler** (`POST /api/intake`) returning strict structured JSON validated against Zod.
- Displays extracted lines for **review and editing before any cost is calculated**, explicitly flagging **which values were inferred**.
- On timeout, error, invalid JSON, cap hit, or disabled AI → clear message + graceful fallback to manual form.
- **This is the only place an LLM is used.** Cost calculation and recommendations are 100% deterministic code.
- Full prompt(s), schema, rationale, and failed prompt iterations recorded in **`PROMPTS.md`**.
- Zero-budget execution: **External paid LLM API budget is strictly `$0`** (previous `$5/day` placeholder removed). Local **Ollama** is used only for optional development-time extraction with zero secrets in repo/bundle. Production Vercel Hobby runs with `ENABLE_AI_INTAKE=false`, manual input primary, and zero AI API dependency.

### MVP 3 — Deterministic Cost Engine
For each workload line, compute (decimal-safe, zero AI):
1. **Current monthly cost** from published per-token prices.
2. **Model downgrade:** cheapest model(s) whose quality tier meets the user's requirement for that task type (backed by `MODEL_TIERS.md` and `PRICING_SOURCES.md`).
3. **Prompt caching:** savings on repeated prefix using each provider's **real cache write/read pricing** (omitted when unsupported).
4. **Batch pricing:** savings on the share of traffic that can wait up to 24 hours (only when supported).
5. **Routing:** savings if an assumed share of easy requests routes to a small model while the rest stays on the current model (explicitly state assumed split and rationale).
6. **Committed capacity (Meterline):** illustrative flat **20% off list price** scenario shown separately on top, clearly labeled as an unverified assumption.

Rules:
- **No double-counting.** Show the exact sequential application order (e.g., baseline → downgrade *or* routing → caching on the resulting active model → batch on non-cached eligible share → separate illustrative committed-capacity scenario) and prove non-double-counting with automated tests.
- Never fabricate pricing or treat unknown models as `$0`.

### MVP 4 — Results Page
- Big, clear headline figures: **current monthly spend**, **optimised monthly spend**, **annual savings** (plus monthly savings & `%` reduction).
- Per-line breakdown: current model & cost → recommended change → savings + **one-sentence reason**.
- Comparison of **top 3 model options** per line (price, quality tier, trade-off).
- **Recharts** chart showing how much each lever contributes (downgrade, caching, batch, routing), plus current vs. optimized and provider/workload views.
- **`> $1,000/month` savings:** prominent Meterline section explaining committed-capacity savings (prototype preview CTA when `ENABLE_LEAD_CAPTURE=false`; live lead/call CTA when enabled on commercial hosting).
- **`< $50/month` savings (or already efficient):** honest message without inventing savings, plus *"tell me when prices drop for my stack"* hook (gated by `ENABLE_LEAD_CAPTURE`).
- Screenshot-worthy, responsive, accessible visual quality.

### MVP 5 — Lead Capture, Storage, Transactional Email & Abuse Protection
Implemented completely behind feature flags (`ENABLE_LEAD_CAPTURE`, `ENABLE_TRANSACTIONAL_EMAIL`), **disabled in Vercel Hobby**:
- Email capture form with optional company name, role, and monthly LLM spend band (shown only after results are visible).
- PostgreSQL persistence via Supabase Free (`leads` table migration with strict RLS; writes blocked when flag is `false`).
- Transactional email adapter (`Resend` free tier) sending the shareable report link when `ENABLE_TRANSACTIONAL_EMAIL=true` and `RESEND_API_KEY` + verified domain are configured.
- Abuse protection on **both** `/api/leads` and `/api/intake`: IP rate limiting, max payload/input length limits, Zod validation, and loopback-only Ollama validation (`$0` external paid LLM API policy).

### MVP 6 — Shareable Result URL (Operational on Hobby!)
- Unique public URL: `/r/[publicId]` using non-sequential crypto-random identifier.
- **Email, company name, and confidential notes are stripped** from public report payloads; models, volumes, assumptions, and savings are shown.
- **Dynamically generated Open Graph image** (`opengraph-image.tsx` via `next/og`) displaying the savings figure, plus Twitter/X card meta tags.
- `noindex` option available/documented (note: prototype public reports keep `noindex` by default unless configured for public growth loop on commercial launch; see `ARCHITECTURE.md` / `DEPLOYMENT.md`).
- Also supports **Download**, **Print**, and **Copy Summary** without requiring DB availability.

---

## 5. Exact Required Deliverables & Root Filenames (from PDF)

### Engineering Files (Repo Root)
1. `README.md` — 2–3 sentences, 3+ screenshots & demo video link placeholder, quick start, env vars, 5 trade-offs ("Decisions"), deployed URL.
2. `ARCHITECTURE.md` — Mermaid/ASCII system diagram, plain-English → report data flow, stack justification, LLM cost/latency bounding, 10,000 reports/day scaling plan.
3. `BUILD_LOG.md` — Exact daily format (`## Day X — YYYY-MM-DD`, `**Hours worked:**`, `**Shipped today:**`, `**Learned:**`, `**Stuck on:**`, `**Tomorrow:**`) across 6 days.
4. `RETRO.md` — 5 required reflection questions (150–400 words each).
5. `TESTS.md` — Every automated test, file name, coverage, run command (min 8 tests: ≥5 cost engine incl. non-double-counting, ≥2 LLM output validation).
6. `.github/workflows/ci.yml` — Lint, type-check, and tests on every push to `main`.
7. `PRICING_SOURCES.md` — Every model price + cache pricing, official URL, and verification date (`YYYY-MM-DD`) in exact PDF format.
8. `MODEL_TIERS.md` — Quality tiers per task type, source links, and judgment notes.
9. `PROMPTS.md` — Full LLM prompts, output schema, design rationale, and failed iterations.

### Entrepreneurial Files (Repo Root)
10. `GTM.md` (300–700 words) — Exact target user (title + stage), trigger moment, channels, first 100 users in 30 days at ₹0, Meterline-unique channel, week-1 success metrics.
11. `UNIT_ECONOMICS.md` (300–700 words) — LTV/margin/contract assumptions, CAC per channel, report → call → customer funnel math, path to `$1M ARR` in 18 months.
12. `CUSTOMER_CONVERSATIONS.md` (3 **real** conversations, 150–300 words each) — **User-authored only. AI must never fabricate interviews.** Template provided with pending marker.
13. `LANDING_COPY.md` — Hero headline (≤10 words), subheadline (≤25 words), primary CTA, social proof block (explicitly labeled mocked), FAQ with 5 real questions incl. *"Is my data stored?"* and *"How accurate is this?"*.
14. `METRICS.md` (200–500 words) — North Star metric (not DAU), 3 input metrics, first instrumentation, pivot threshold.

### Supporting Documentation
- `PRD.md`, `FREE_TIER_AUDIT.md`, `KNOWN_LIMITATIONS.md`, `DATABASE_SCHEMA.md`, `COST_ENGINE.md`, `SECURITY_REVIEW.md`, `DEPLOYMENT.md`, `QA_REPORT.md`, `CHANGELOG.md`.

---

## 6. Quality, Performance & Git Targets (from PDF)

- **Lighthouse mobile scores on deployed URL:** Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90.
- **No website builders or prebuilt dashboard templates.** Custom Tailwind + shadcn/ui components.
- **No secrets in repo or client bundle.** All LLM/DB/email secrets server-only.
- **Cost safety:** Strictly **`$0`** external paid LLM API spend (no paid keys anywhere in repo, env, or production).
- **Git hygiene:** Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`), meaningful messages, commits on **at least 5 distinct calendar days** within the 6-day window.

---

## 7. Non-Commercial Prototype Notice & Open Items Before Phase 1

- **Live lead capture & email on Hobby:** Kept **disabled** (`ENABLE_LEAD_CAPTURE=false`, `ENABLE_TRANSACTIONAL_EMAIL=false`) to respect Vercel Hobby's non-commercial terms and avoid collecting personal data on the prototype.
- **Real customer interviews:** User must conduct 3 real 10–15 minute conversations and fill `CUSTOMER_CONVERSATIONS.md` prior to submission.
- **Currency default:** **Confirmed USD (`$`) exclusively** for MVP.
- **Report management without login:** **Approved** — 256-bit CSPRNG `manage_token`, SHA-256 hash stored in PostgreSQL, raw token in `Secure; HttpOnly; SameSite=Lax` cookie (`Path=/api/reports/<publicId>`). Never exposed in URLs, JSON responses, logs, or `localStorage`.

**Status:** Awaiting user approval of revised Phase 0 deliverables before starting Phase 1.
