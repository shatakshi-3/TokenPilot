# TokenPilot — System Architecture

**Document Version:** 1.1.0 (Phase 12 — Implemented & Verified)  
**Last Updated:** 2026-12-22  
**Currency:** USD (`$`) exclusively for MVP  
**External Paid LLM API Budget:** Strictly **$0** (no paid LLM keys in repo, env, or production)  
**Deployment Separation:** Personal non-commercial prototype on **Vercel Hobby** vs. future commercially eligible hosting

---

## 1. Architectural Principles

1. **Deterministic Core:** All cost math, lever evaluations, model eligibility checks, and recommendations execute in a pure, side-effect-free TypeScript module (`src/lib/cost-engine/`). Zero AI is ever used in calculations.
2. **Decoupled Pricing Registry:** Model metadata, published prices, cache write/read rates, batch discounts, and official source URLs live in `src/lib/pricing/`, completely separate from calculation code.
3. **Zero Paid Dependencies:** External paid LLM API budget is strictly **$0**. Local Ollama is an optional development-only extraction helper. Production works 100% with manual input and zero AI dependency.
4. **Graceful Degradation:** Every optional external integration (Supabase DB, local Ollama, Brevo transactional email) fails safely without blocking core analysis, dashboard rendering, download, print, or copy.
5. **Implementation vs. Deployment Separation:** Assignment-required Meterline conversion, lead capture, `leads` table schema, and transactional email adapter are designed and implemented behind environment-controlled feature flags — kept **disabled (`false`)** on the personal, non-commercial Vercel Hobby deployment.
6. **Privacy by Default:** Public shareable reports (`/r/[publicId]`) strip private notes, email, company name, and management tokens. Report ownership revocation uses a high-entropy token hashed with SHA-256 in PostgreSQL and stored client-side in a `Secure; HttpOnly; SameSite=Lax` cookie — never in URLs, public responses, logs, or `localStorage`.

---

## 2. System Diagram

```mermaid
flowchart TB
    subgraph Client["Browser (React / Next.js Client Components)"]
        Landing["Landing Page (/)"]
        Analyzer["Workload Analyzer (/analyze)<br/>Multi-line Form + localStorage Draft"]
        IntakeUI["Plain-English Intake Box<br/>(Optional; Dev Ollama Only)"]
        Dashboard["Results Dashboard<br/>KPIs, Recharts, Top 3 Models, Levers"]
        Export["Offline Export<br/>Download JSON/MD, Print, Copy"]
        PublicView["Public Report View (/r/publicId)"]
    end

    subgraph Server["Next.js App Router (Server Components & Route Handlers)"]
        Config["Feature Flag & Env Guard<br/>(src/lib/config/env.ts)"]
        IntakeAPI["POST /api/intake<br/>(Zod + Rate Limit + Local Ollama Only)"]
        ReportsAPI["POST /api/reports<br/>GET / PATCH / DELETE /api/reports/publicId"]
        LeadsAPI["POST /api/leads<br/>(Disabled 403 on Hobby)"]
        HealthAPI["GET /api/health"]
        OGGen["GET /r/publicId/opengraph-image<br/>(next/og Dynamic PNG)"]
        Engine["Deterministic Cost Engine<br/>(src/lib/cost-engine/)"]
        Registry["Pricing Registry (6+ Providers x 3 Tiers)<br/>(src/lib/pricing/)"]
    end

    subgraph LocalDev["Optional Local Dev Machine"]
        Ollama["Ollama (127.0.0.1:11434)<br/>MIT App / $0 Local Compute"]
    end

    subgraph ExternalFree["External Free-Tier Services (No Card)"]
        Supabase[("Supabase Free (PostgreSQL + RLS)<br/>reports, workloads, pricing_snapshots<br/>leads (Migration Only / Off on Hobby)")]
        Brevo["Brevo v3 SMTP API<br/>(Feature-flagged)"]
    end

    Landing --> Analyzer
    IntakeUI -->|"if ENABLE_AI_INTAKE=true"| IntakeAPI
    IntakeAPI -->|"Loopback Only, 8s Timeout"| Ollama
    IntakeAPI -.->|"403/503/Timeout/Invalid JSON → Manual Form"| Analyzer
    IntakeAPI -->|"Validated Draft + inferredFields[]"| Analyzer

    Analyzer --> Engine
    Registry --> Engine
    Engine --> Dashboard
    Dashboard --> Export

    Dashboard -->|"Save & Share"| ReportsAPI
    ReportsAPI -->|"Service Role (Server-Only)"| Supabase
    ReportsAPI -->|"Set-Cookie: HttpOnly manage_token"| Client
    PublicView --> ReportsAPI
    PublicView --> OGGen
    OGGen --> Supabase

    Dashboard -.->|"ENABLE_METERLINE_CTA=false on Hobby"| DisabledCTA["Illustrative 20% Scenario Only<br/>(No Promo CTA / No PII on Hobby)"]
    Dashboard -.->|"ENABLE_LEAD_CAPTURE=true (Commercial Host)"| LeadsAPI
    LeadsAPI -.->|"Blocked on Hobby"| Supabase
    ReportsAPI -.->|"ENABLE_TRANSACTIONAL_EMAIL=true"| Brevo
    Config --> IntakeAPI
    Config --> ReportsAPI
    Config --> LeadsAPI
```

---

## 3. Repository & Folder Structure

```text
TokenPilot/
├── .github/workflows/ci.yml        # Lint, typecheck, unit tests on push to main
├── supabase/
│   └── migrations/
│       ├── 0001_initial_schema.sql # reports, workloads, pricing_snapshots + RLS
│       └── 0002_leads_disabled.sql # leads table + RLS (authored, unused on Hobby)
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout, metadata, typography, toaster
│   │   ├── globals.css             # Tailwind CSS + design tokens + @media print rules
│   │   ├── page.tsx                # Landing page (Server Component)
│   │   ├── analyze/
│   │   │   └── page.tsx            # Workload analyzer + intake + live results view
│   │   ├── r/
│   │   │   └── [publicId]/
│   │   │       ├── page.tsx        # Public PII-stripped shareable report page
│   │   │       └── opengraph-image.tsx # Dynamic OG PNG showing savings figure
│   │   ├── methodology/
│   │   │   └── page.tsx            # Pricing methodology, formulas, sources, dates
│   │   ├── privacy/page.tsx        # Privacy & data handling disclosure
│   │   ├── terms/page.tsx          # Non-commercial prototype terms
│   │   └── api/
│   │       ├── health/route.ts     # Liveness + safe public capability flags
│   │       ├── intake/route.ts     # Optional local Ollama extraction
│   │       ├── reports/
│   │       │   ├── route.ts        # POST create saved/shareable report
│   │       │   └── [publicId]/route.ts # GET public projection; PATCH/DELETE owner
│   │       └── leads/route.ts      # POST lead capture (disabled when flag=false)
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives (accessible Radix)
│   │   ├── layout/                 # Header, Footer, ModeBanner
│   │   ├── landing/                # Hero, DashboardPreview (illustrative), Steps, FAQ
│   │   ├── analyzer/               # WorkloadForm, WorkloadList, IntakePanel, ReviewModal
│   │   ├── dashboard/              # KpiCards, LeverChart, ProviderChart, WorkloadTable,
│   │   │                           # ModelComparison, Recommendations, MeterlineScenarioCard,
│   │   │                           # LowSavingsState, ShareDialog, ExportActions
│   │   └── leads/                  # LeadCaptureForm (rendered only when flag=true)
│   ├── lib/
│   │   ├── config/
│   │   │   ├── env.ts              # Zod-validated server env & feature flags
│   │   │   └── public-flags.ts     # Safe subset of booleans passed to UI
│   │   ├── cost-engine/            # PURE TypeScript, Decimal.js, zero I/O, zero AI
│   │   │   ├── index.ts            # Public engine API
│   │   │   ├── types.ts            # WorkloadInput, ScenarioResult, ReportOutput
│   │   │   ├── decimal.ts          # Decimal helpers & rounding policy
│   │   │   ├── baseline.ts         # Per-line & portfolio baseline cost
│   │   │   ├── levers.ts           # Downgrade, caching, batch, routing, committed-capacity
│   │   │   ├── pipeline.ts         # Sequential non-double-counting orchestrator
│   │   │   ├── recommendations.ts  # Deterministic top-3 ranking & one-sentence reasons
│   │   │   └── format.ts           # USD & token display formatting
│   │   ├── pricing/
│   │   │   ├── types.ts            # ModelEntry, ProviderId, TaskType, QualityReq
│   │   │   ├── registry.ts         # ≥6 providers × 3 tiers (≥18 models), USD, sourced
│   │   │   ├── model-tiers.ts      # Task-type × quality-tier eligibility + source links
│   │   │   └── lookup.ts           # Safe lookup (never defaults unknown price to $0)
│   │   ├── validation/
│   │   │   ├── workload.ts         # Shared client/server Zod schemas
│   │   │   ├── intake.ts           # Plain-English request & structured LLM output schema
│   │   │   ├── report.ts           # Save/update report Zod schemas
│   │   │   └── lead.ts             # Lead form Zod schema (flag-gated)
│   │   ├── intake/
│   │   │   ├── adapter.ts          # Pluggable intake provider interface
│   │   │   ├── ollama.ts           # Loopback-only local Ollama adapter (dev only)
│   │   │   └── prompt.ts           # System/user extraction prompt (synced w/ PROMPTS.md)
│   │   ├── db/
│   │   │   ├── supabase-server.ts  # Server-only service_role client (never imported in client)
│   │   │   ├── reports-repo.ts     # CRUD + public projection + graceful fallback errors
│   │   │   └── leads-repo.ts       # Gated insert (refuses writes when flag=false)
│   │   ├── email/
│   │   │   ├── adapter.ts          # Transactional email interface
│   │   │   ├── brevo.ts            # Brevo v3 SMTP API client (server-only)
│   │   │   └── handler.ts          # Owner-auth + public-only email handler
│   │   ├── security/
│   │   │   ├── manage-token.ts     # 32-byte CSPRNG, SHA-256 hash, timingSafeEqual, cookies
│   │   │   ├── rate-limit.ts       # Best-effort sliding-window IP limiter
│   │   │   └── headers.ts          # Safe error builder & security header helpers
│   │   └── export/
│   │       ├── markdown.ts         # Downloadable / copyable Markdown report generator
│   │       └── json.ts             # Downloadable structured JSON report export
│   └── tests/
│       ├── unit/                   # Cost engine, pricing registry, intake schema, tokens
│       ├── integration/            # Route handlers, validation, flag gating, DB fallback
│       └── e2e/                    # Playwright full user journeys & responsive/a11y checks
├── .env.example                    # Placeholder keys only (no real secrets)
├── PRICING_SOURCES.md              # Exact PDF format: official URLs & verified dates
├── MODEL_TIERS.md                  # Quality tiers per task type + evidence links
├── PROMPTS.md                      # Exact intake prompts, schema, failed iterations
├── GTM.md                          # 300–700 words (PDF requirement)
├── UNIT_ECONOMICS.md               # 300–700 words (PDF requirement)
├── METRICS.md                      # 200–500 words, North Star ≠ DAU (PDF requirement)
├── LANDING_COPY.md                 # Headline, subheadline, CTA, mocked proof, 5 FAQs
├── CUSTOMER_CONVERSATIONS.md       # User-authored 3 real interviews (NEVER AI-fabricated)
├── TESTS.md                        # Exact PDF test catalog (min 8 tests)
├── RETRO.md                        # 5 reflection questions (150–400 words each)
├── README.md                       # Overview, screenshots, quickstart, 5 Decisions
├── BUILD_LOG.md                    # Exact 6-day PDF format
├── ARCHITECTURE.md                 # This file
├── DATABASE_SCHEMA.md              # Schema, ERD, RLS, manage_token lifecycle
├── COST_ENGINE.md                  # Formulas, pipeline, rounding, test matrix
├── FREE_TIER_AUDIT.md              # Verified ₹0 service limits & dates
├── KNOWN_LIMITATIONS.md            # Explicit constraints & disabled items
├── SECURITY_REVIEW.md              # Phase 10 security audit
├── QA_REPORT.md                    # Phase 11 executed test evidence
├── DEPLOYMENT.md                   # Hobby prototype vs. commercial activation
├── CHANGELOG.md                    # Milestone changes
└── PRD.md                          # Source-of-truth product requirements
```

---

## 4. Feature Flags & Environment Policy

All flags are parsed once in `src/lib/config/env.ts` using Zod. Unset flags default to the **safest non-commercial, zero-cost setting**.

| Env Variable | Hobby Prototype | Commercial Host (Future) | Behavior When `false` |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_MODE` | `prototype` | `production` | Shows non-commercial prototype badge in footer/banners. |
| `ENABLE_ILLUSTRATIVE_COMMITTED_SCENARIO` | `true` | `true` | Displays the clearly labeled 20% illustrative committed-capacity math scenario inside cost breakdowns (informational only; no sales CTA). |
| `ENABLE_METERLINE_CTA` | **`false`** | `true` | Disables all promotional Meterline CTAs, call-booking links, and sales banners on Hobby. |
| `ENABLE_LEAD_CAPTURE` | **`false`** | `true` | `POST /api/leads` returns HTTP `403` (`{ error: "feature_disabled" }`); UI renders no lead form or sales PII inputs. |
| `ENABLE_TRANSACTIONAL_EMAIL` | **`false`** | `true` | Email adapter refuses to send and logs no PII. |
| `ENABLE_AI_INTAKE` | **`false`** (local dev opt-in: `true`) | Local/env-controlled | `POST /api/intake` returns HTTP `503` (`{ code: "ai_unavailable" }`); UI shows clear fallback notice to manual form. |
| `ENABLE_SHAREABLE_REPORTS` | `true` (if Supabase configured) | `true` | If Supabase env vars are missing/paused, degrades gracefully to offline download/print/copy. |
| `OLLAMA_BASE_URL` | Unused in prod (`http://127.0.0.1:11434` dev) | Local only | Strictly validated to loopback (`127.0.0.1` / `localhost` / `::1`) to prevent SSRF. |
| `METERLINE_SAVINGS_THRESHOLD_USD` | `1000` | `1000` | Controls high-savings classification (`savings > $1,000/mo`). |
| `LOW_SAVINGS_THRESHOLD_USD` | `50` | `50` | Controls honest low-savings state (`savings < $50/mo`). |
| `METERLINE_DISCOUNT_PCT` | `20` | `20` | Illustrative flat discount percentage. |

---

## 5. Data Flow: End-to-End

### 5.1 Plain-English Intake → Manual Review (Optional Local Dev Flow)
1. User enters plain-English description (`max 2,000 chars`) in `IntakePanel`.
2. Client calls `POST /api/intake` with `{ text }`.
3. Server checks:
   - `ENABLE_AI_INTAKE === true` and `OLLAMA_BASE_URL` passes loopback validation (otherwise returns `503 { code: "ai_unavailable" }`).
   - Best-effort IP rate limit (`10 req / 10 min / IP`).
   - Zod input validation (`10 <= length <= 2000`).
4. Server calls local Ollama `/api/chat` with `format: "json"`, `stream: false`, `num_predict: 1024`, hard **8-second `AbortSignal.timeout(8000)`**.
5. Server parses JSON and validates against `ExtractedWorkloadsSchema` (Zod). Any inferred defaults are explicitly listed inside `inferredFields[]`; structural failures return `422 { code: "invalid_extraction" }`.
6. Client displays extracted workload lines with clear **"Inferred"** badges. **User must review, edit, and explicitly confirm** before any line enters the analyzer state or cost engine.
7. On any error/timeout/disabled state, manual entry stays open and functional with a clear message.

### 5.2 Analyzer → Deterministic Calculation → Dashboard → Sharing
1. Workloads persist automatically in `localStorage` (`tokenpilot:draft:v1`) across browser reloads (no secret tokens, no PII required).
2. On submit/change, workloads validate via `WorkloadListSchema` (Zod).
3. Pure `calculateReport(workloads, registry, options)` runs synchronously in TypeScript using `decimal.js`:
   - Computes baseline spend (USD) per line and total.
   - Evaluates eligible levers (downgrade, caching, batch, routing, illustrative committed capacity).
   - Runs the sequential non-double-counting pipeline (see [COST_ENGINE.md](file:///Users/shatakshidubey/Documents/TokenPilot/COST_ENGINE.md)).
   - Generates top 3 deterministic recommendations + one-sentence reason per line.
4. Dashboard renders KPI cards, Recharts graphs, per-line breakdown, top 3 alternatives, assumptions/sources, and threshold-aware states (`>$1,000/mo` high-savings note — promotional Meterline CTA **hidden** on Hobby because `ENABLE_METERLINE_CTA=false`; `<$50/mo` honest low-savings state).
5. User exports offline (Markdown download, JSON download, `window.print()`, copy summary) — **zero DB required**.
6. Optionally, user clicks **Save & Share Report**:
   - `POST /api/reports` validates workload inputs, **recomputes all cost numbers server-side** (never trusts client-computed totals!), persists to Supabase with a crypto-random `public_id` and `SHA-256(manage_token)`.
   - Sets `Set-Cookie: tp_mgr_<publicId>=<rawToken>; HttpOnly; Secure; SameSite=Lax; Path=/api/reports/<publicId>; Max-Age=31536000`.
   - Returns `{ publicId, shareUrl, isPublic }` (**never** returns `manage_token` or its hash in JSON!).
   - Client stores only the non-secret `{ publicId, title, createdAt }` summary in `localStorage` so the UI knows to show **Disable Sharing / Delete** buttons.
7. Visitors open `/r/[publicId]`:
   - Server fetches safe public projection (**no** `private_notes`, `email`, `company`, `manage_token_hash`).
   - `/r/[publicId]/opengraph-image` generates a dynamic `1200×630` PNG via `next/og` showing total monthly/annual savings figure and TokenPilot branding (with Twitter/X card meta tags).

---

## 6. API Route Contracts

All routes return consistent JSON errors (`{ error: { code, message } }`) — never raw stack traces or internal DB details.

| Method & Route | Purpose | Auth / Guard | Flag Dependency | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/health` | Liveness + safe boolean feature availability (no secrets) | Public | None | `200` |
| `POST /api/intake` | Plain-English → candidate workload JSON | IP rate limit, 2,000-char max, loopback URL check, 8s timeout, Zod | `ENABLE_AI_INTAKE` | `200`, `400`, `422`, `429`, `503` |
| `POST /api/reports` | Validate, **recompute server-side**, persist report, set HttpOnly manage cookie | IP rate limit, max 25 workload lines, Zod | Supabase configured | `201`, `400`, `429`, `503` |
| `GET /api/reports/[publicId]` | Fetch public PII-stripped report (`404` if private/deleted/unknown) | `publicId` format check; returns `canManage` boolean only if valid cookie present | Supabase configured | `200`, `404`, `503` |
| `PATCH /api/reports/[publicId]` | Toggle `is_public` (disable/enable sharing) or update `title` | **Requires valid HttpOnly `tp_mgr_<publicId>` cookie** matched via `timingSafeEqual(sha256(cookie), storedHash)` | Supabase configured | `200`, `400`, `401`, `404`, `503` |
| `DELETE /api/reports/[publicId]` | Permanently delete report + cascaded workloads + clear cookie | **Requires valid HttpOnly `tp_mgr_<publicId>` cookie** | Supabase configured | `200`, `401`, `404`, `503` |
| `POST /api/leads` | Capture optional lead + optionally trigger email | IP rate limit, consent boolean required, Zod | **`ENABLE_LEAD_CAPTURE`** (OFF on Hobby) | `201`, `400`, `403` (disabled), `429`, `503` |

---

## 7. Security Architecture

- **Server-Side Authorization (Primary Boundary):** Because `SUPABASE_SERVICE_ROLE_KEY` bypasses PostgreSQL RLS, **every** server-side database operation must execute explicit authorization, ownership, feature-flag, and Zod validation checks inside the Route Handler / repository layer before querying or mutating data. RLS policies act strictly as **defense in depth** (blocking direct `anon`/`authenticated` PostgREST access), never as the primary authorization boundary.
- **Public Projection & Grants Verification:** `public_reports` and server-side public queries expose only explicitly whitelisted non-sensitive fields (`public_id`, `title`, cost metrics, `summary_breakdown`, `pricing_version`, `created_at`). `email`, `company`, `private_notes`, internal UUIDs, and `manage_token_hash` are never selected or returned. Phase 8/11 integration tests must verify these fields cannot be retrieved via public endpoints or views.
- **Zero Secrets in Client Bundle:** Only `NEXT_PUBLIC_*` non-sensitive values exist client-side. `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, and server flags stay strictly server-only (enforced via `server-only` import guard).
- **Server-Side Recalculation:** `POST /api/reports` accepts raw workload inputs and **re-runs the deterministic cost engine server-side** before inserting totals. Clients cannot forge savings figures on public OG images.
- **High-Entropy `manage_token` Security:**
  - Generated via `crypto.randomBytes(32).toString('base64url')` (256 bits of entropy).
  - Only `SHA-256(manage_token)` (hex) is stored in PostgreSQL.
  - Verified with `crypto.timingSafeEqual` to eliminate timing side channels.
  - Stored in `HttpOnly; SameSite=Lax; Path=/api/reports/<publicId>` cookie (`Secure` enabled in HTTPS/production; omitted only on local HTTP `localhost` dev so cookies function locally).
  - Never placed in URLs, JSON responses, logs, or `localStorage`.
  - **Recovery limitation:** Clearing browser cookies, switching devices, or using incognito mode permanently prevents owner modification/deletion of that report (no user accounts in MVP).
- **SSRF Protection on Ollama Adapter:** `OLLAMA_BASE_URL` is parsed with `new URL()` and rejected unless hostname is strictly `127.0.0.1`, `localhost`, or `::1` and protocol is `http:` or `https:`.
- **Rate Limiting:** Best-effort per-IP sliding window limiter in memory (bounded map size to avoid memory exhaustion). Documented as per-warm-instance on serverless Vercel Hobby; distributed Redis recommended when scaling commercially.
- **Security Headers (`next.config.ts`):** Enforced `Content-Security-Policy` (no `'unsafe-eval'` in prod; dev-only for HMR), prod-only `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, and `X-Robots-Tag: noindex, nofollow` on `/r/[publicId]`.
- **Safe Error Handling:** Centralized error mapper strips Postgres/Zod/network internals and logs only safe error codes without user text, notes, cookies, or emails.

### Implemented Hardening Updates (Phases 8–11)
- **Atomic Persistence (`0004_atomic_create_report_rpc.sql`):** Report + workloads inserts execute inside a single PostgreSQL transaction via `SECURITY INVOKER` RPC `create_report_with_workloads` (`EXECUTE` granted solely to `service_role`). `supabase-server.ts` applies a `6,000 ms` `AbortSignal.timeout` wrapper.
- **Strict Public Share Route (`/r/[publicId]`):** Calls `getPublicReportOnly()` exclusively, sends true **HTTP `404`** (`notFound()`, no streaming `loading.tsx` boundary) for private/missing/deleted/invalid IDs, and serves dynamic `next/og` PNG cards (`public, max-age=300` for public; `no-store` generic PNG fallback for non-public states).
- **Client/Server Export Split & Lazy Charts:** Client-safe export DTO lives in `src/lib/export/types.ts` (zero `server-only`/DB imports); `SpendCharts` (Recharts) lazy-loads via `next/dynamic` (`ssr: false`) on `/results`.
- **Bounded Rate Limiting & Intake CSRF:** `SlidingWindowRateLimiter` enforces strict FIFO/LRU `maxEntries=1000` even for active keys and prefers `x-vercel-forwarded-for`; `POST /api/intake` validates CSRF, `Content-Type`, and UTF-8 byte length.

---

## 8. Bounding Cost & Latency (Strictly `$0` External Paid LLM Budget)

TokenPilot enforces a **hard `$0` external paid LLM API budget**:
- No OpenAI, Anthropic, or other paid LLM SDK or API key is installed, provisioned, or configured.
- Production Vercel Hobby runs with `ENABLE_AI_INTAKE=false`, so **zero** external LLM calls can ever occur.
- Optional local development extraction via Ollama runs exclusively on local hardware (`$0` API cost) with:
  - Hard input length cap (`2,000` characters)
  - Hard output cap (`num_predict: 1024`)
  - Hard timeout (`8,000 ms`)
  - Zero automatic retries on malformed JSON (fails fast to manual form)
  - Rate limit (`10 req / 10 min / IP`)

---

## 9. Stack Justification & Trade-Offs

| Choice | Why Selected | Key Trade-Off |
| :--- | :--- | :--- |
| **Next.js (App Router) + TS** | Unified SSR + API routes + native `next/og` dynamic OG images + shared Zod/engine types + zero-cost Hobby preview. | More framework surface than a static SPA; serverless cold starts affect in-memory rate limits. |
| **Tailwind CSS + shadcn/ui** | Custom technical SaaS design (no prebuilt templates), accessible Radix primitives, small CSS payload. | More upfront markup than a prebuilt UI kit. |
| **Decimal.js** | Eliminates IEEE 754 floating-point drift on sub-cent per-million token math (`$0.075/1M`). | Slight bundle overhead (~14 KB gzipped), negligible for <100 lines. |
| **Recharts** | Composable React charts driven strictly by real calculated arrays. | Needs explicit sizing wrappers for responsive mobile overflow safety. |
| **Supabase Free (Postgres + RLS)** | Real relational schema, RLS security, zero-cost tier, no credit card. | 7-day inactivity auto-pause & no daily backups on Free tier → mitigated by offline fallback. |
| **Ollama (Dev-Only)** | Demonstrates real structured LLM intake with zero cloud spend and zero data exfiltration. | Not available in Vercel serverless prod; requires local user install. |
| **HttpOnly `manage_token` Cookie** | Owner-only sharing revocation without building auth/passwords. | Clearing cookies or changing browsers permanently loses management access. |

---

## 10. Theoretical Scaling Scenario: 10,000 Reports / Day

> **Scope Notice:** 10,000 reports/day (~300,000/month) is a **documented theoretical scaling scenario**, **not** an MVP capacity guarantee or target built into the prototype. Per YAGNI and the ₹0 budget, **no premature scaling infrastructure** (Redis clusters, queues, replicas, or CDN orchestration) is implemented in the MVP.

If real traffic ever approached 10,000 reports/day, the following changes would be introduced:
1. **Hosting:** Move off Vercel Hobby (non-commercial) to Vercel Pro or containerized Node hosting (e.g., Fly.io / Railway / AWS ECS) with horizontal autoscaling.
2. **Database:** Upgrade Supabase to Pro (no 7-day pause, automated daily backups, PITR, Supavisor connection pooling, read replica if needed). At ~5 KB/report (1 report + ~4 workload rows), 300k reports/mo ≈ **1.5 GB/month** — well beyond Free tier's 500 MB cap, requiring retention/archival policies and indexed partition keys (`created_at`).
3. **Distributed Rate Limiting:** Replace in-memory limiter with Redis (e.g., Upstash / managed Redis) for global IP quotas and abuse protection.
4. **OG Image Caching:** Set immutable CDN cache headers (`Cache-Control: public, max-age=31536000, immutable` keyed by `publicId` + `updated_at` hash) so viral tweets/HN traffic serves PNGs from edge cache without regenerating per hit.
5. **Email Delivery:** Move from Brevo free tier to a higher-volume plan on a verified domain with async queue (e.g., Inngest/SQS), retry/backoff, and bounce/complaint webhooks.
6. **Observability & Pricing Ops:** Add structured error tracking (e.g., Sentry), latency metrics, and automated scheduled diff checks alerting engineers when official provider pricing pages change.
