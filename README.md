# TokenPilot — AI/LLM Cost Optimization Platform

**[Live Demo](https://token-pilot-blue.vercel.app/)** · **[GitHub Repository](https://github.com/shatakshi-3/TokenPilot)** · **[Watch TokenPilot Demo](https://drive.google.com/file/d/1eqvetSQu4xbSgeShphKZC9rRhuL9DA2W/view?usp=sharing)**

TokenPilot is a deterministic AI/LLM cost optimization platform built for developers, startup founders, CTOs, and AI product teams. It analyzes workload token volumes and latency/quality constraints across 18 models (6 providers × 3 tiers), computes baseline and sequential non-double-counted savings in USD, and produces interactive dashboards, downloadable reports, shareable public links, and transactional report-link emails.

> **Submission Scope Note:** Meterline promotional CTAs and lead-generation capture are intentionally excluded from this project submission and remain disabled (`ENABLE_METERLINE_CTA=false`, `ENABLE_LEAD_CAPTURE=false`).

---

## Demo Video

[Watch TokenPilot Demo](https://drive.google.com/file/d/1eqvetSQu4xbSgeShphKZC9rRhuL9DA2W/view?usp=sharing)

**Live Application:** https://token-pilot-blue.vercel.app/

---

## Core Features

- **AI Workload Cost Analysis (`/analyze`):** Multi-workload entry with Zod v4 validation, per-request long-context fields, caching/batching inputs, custom USD overrides, and `localStorage` draft persistence.
- **Deterministic Optimization & Savings Engine:** Exact `decimal.js` USD calculations across 18 verified models (`openai`, `anthropic`, `google`, `mistral`, `deepseek`, `groq`), enforcing sequential non-double-counting and provider-gated cache/batch stacking.
- **Interactive Results Dashboard & Charts (`/results`):** Executive KPI summary, lazy-loaded Recharts visualizations, top 3 quality-eligible model recommendations per workload, conditional pricing caveats, and pricing source links.
- **Report Downloads & Exports:** One-click Markdown (`.md`) and JSON (`.json`) downloads, print layout, and clipboard summary copy.
- **Database Persistence & Shareable Reports (`/r/[publicId]`):** Supabase PostgreSQL persistence via atomic single-transaction RPC (`0004`), scoped `HttpOnly` cookie ownership, strict HTTP `404` on private reports, `noindex` metadata, and dynamic `1200×630` Open Graph PNGs.
- **Transactional Report Emails (`POST /api/reports/[publicId]/email`):** Brevo v3 SMTP API integration allowing authenticated report owners to email public report summaries and links with `EMAIL_TEST_RECIPIENT` test-mode support.

---

## Screenshots

### Landing Page (`/`)
![TokenPilot Landing Page](docs/screenshots/landing.jpg)

### Workload Analyzer (`/analyze`)
![TokenPilot Workload Analyzer](docs/screenshots/analyzer.jpg)

### Results Dashboard (`/results`)
![TokenPilot Results Summary](docs/screenshots/results-summary.jpg)

![TokenPilot Cost Breakdown Charts](docs/screenshots/results-charts.jpg)

### Save, Share & Email Controls (`/results`)
![TokenPilot Save, Share and Email Controls](docs/screenshots/save-and-email.jpg)

---

## Quick Start

```bash
git clone https://github.com/shatakshi-3/TokenPilot.git
cd TokenPilot
npm install
cp .env.example .env.local
```

Run locally in development mode:

```bash
npm run dev
```

Run verification and production build:

```bash
npm run lint
npm run typecheck
npm test
npm audit
npm run build
npm run start
```

Deploy to Vercel: connect the GitHub repository in Vercel, configure the environment variables below for Production (`NEXT_PUBLIC_SITE_URL=https://token-pilot-blue.vercel.app`), and deploy. See [DEPLOYMENT.md](file:///Users/shatakshidubey/Documents/TokenPilot/DEPLOYMENT.md) for Supabase migration steps (`0001`–`0004`).

---

## Environment Variables

> Configure the environment variables using your own values. Never commit secrets or `.env.local`.

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_MODE` | Public | Application mode (`prototype`) |
| `NEXT_PUBLIC_SITE_URL` | Public | Exact origin for CSRF checks, canonical URLs, and OG metadata (`https://token-pilot-blue.vercel.app` in production) |
| `ENABLE_ILLUSTRATIVE_COMMITTED_SCENARIO` | Public flag | Controls visibility of the clearly labeled illustrative 20% scenario |
| `ENABLE_METERLINE_CTA` | Public flag | Keep `false` (Meterline promo CTAs excluded from submission) |
| `ENABLE_LEAD_CAPTURE` | Public flag | Keep `false` (lead capture excluded from submission) |
| `ENABLE_TRANSACTIONAL_EMAIL` | Public flag | Enables `POST /api/reports/[publicId]/email` (`false` by default) |
| `ENABLE_AI_INTAKE` | Public flag | Enables optional local dev-only Ollama extraction (`false` in production) |
| `METERLINE_SAVINGS_THRESHOLD_USD` | Public | High-savings threshold (`1000`) |
| `LOW_SAVINGS_THRESHOLD_USD` | Public | Low-savings threshold (`50`) |
| `METERLINE_DISCOUNT_PCT` | Public | Illustrative discount percentage (`20`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL for report persistence |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon key (direct `anon` table access revoked by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Supabase service-role key used strictly in server repository code |
| `BREVO_API_KEY` | **Server-only** | Brevo v3 SMTP API key for transactional report emails |
| `BREVO_SENDER_EMAIL` | **Server-only** | Verified sender email address for Brevo |
| `BREVO_SENDER_NAME` | **Server-only** | Sender display name (defaults to `TokenPilot`) |
| `EMAIL_TEST_RECIPIENT` | **Server-only** | Optional test-mode restriction limiting sends to a single verified inbox |
| `OLLAMA_BASE_URL` | **Server-only** | Optional local loopback Ollama URL (`127.0.0.1` / `localhost` / `::1`) |
| `OLLAMA_MODEL` | **Server-only** | Optional local Ollama model tag |

---

## Architecture & Engineering Decisions

1. **Deterministic TypeScript + `decimal.js` over LLM math:** Guarantees reproducible, zero-hallucination financial estimates at `$0` paid AI API spend, trading automated price scraping for explicit verified updates in [PRICING_SOURCES.md](file:///Users/shatakshidubey/Documents/TokenPilot/PRICING_SOURCES.md).
2. **Sequential non-double-counting pipeline + conservative stacking:** Applies caching and batching only on the Step-1 selected model and blocks unverified cache+batch stacking (only Anthropic is `true`; Groq is `false`; others `'unverified'`), preventing inflated `>100%` savings claims.
3. **Scoped `HttpOnly` `manage_token` cookies without user accounts:** Enables zero-login report ownership (`SHA-256` + `timingSafeEqual`, `Path=/api/reports/<publicId>`) without auth friction; trade-off is permanent loss of edit/delete control if browser cookies are cleared.
4. **Strict HTTP `404` on `/r/[publicId]` for private reports:** Prevents existence oracles and avoids widening cookie paths to SSR pages; owners access private reports via `/results → Saved Reports → Load`.
5. **Single-transaction PostgreSQL RPC (`create_report_with_workloads`) + Brevo test-mode isolation:** Eliminates orphaned report rows from two-step PostgREST inserts, preserves immutable pricing snapshots, and enforces owner + `isPublic` + CSRF + `EMAIL_TEST_RECIPIENT` gates before calling Brevo.

---

## Documentation Index

- Product & GTM: [PRD.md](file:///Users/shatakshidubey/Documents/TokenPilot/PRD.md) · [GTM.md](file:///Users/shatakshidubey/Documents/TokenPilot/GTM.md) · [UNIT_ECONOMICS.md](file:///Users/shatakshidubey/Documents/TokenPilot/UNIT_ECONOMICS.md) · [METRICS.md](file:///Users/shatakshidubey/Documents/TokenPilot/METRICS.md) · [LANDING_COPY.md](file:///Users/shatakshidubey/Documents/TokenPilot/LANDING_COPY.md) · [CUSTOMER_CONVERSATIONS.md](file:///Users/shatakshidubey/Documents/TokenPilot/CUSTOMER_CONVERSATIONS.md)
- Engineering & QA: [ARCHITECTURE.md](file:///Users/shatakshidubey/Documents/TokenPilot/ARCHITECTURE.md) · [DATABASE_SCHEMA.md](file:///Users/shatakshidubey/Documents/TokenPilot/DATABASE_SCHEMA.md) · [COST_ENGINE.md](file:///Users/shatakshidubey/Documents/TokenPilot/COST_ENGINE.md) · [PRICING_SOURCES.md](file:///Users/shatakshidubey/Documents/TokenPilot/PRICING_SOURCES.md) · [MODEL_TIERS.md](file:///Users/shatakshidubey/Documents/TokenPilot/MODEL_TIERS.md) · [PROMPTS.md](file:///Users/shatakshidubey/Documents/TokenPilot/PROMPTS.md) · [BUILD_LOG.md](file:///Users/shatakshidubey/Documents/TokenPilot/BUILD_LOG.md) · [RETRO.md](file:///Users/shatakshidubey/Documents/TokenPilot/RETRO.md) · [TESTS.md](file:///Users/shatakshidubey/Documents/TokenPilot/TESTS.md) · [SECURITY_REVIEW.md](file:///Users/shatakshidubey/Documents/TokenPilot/SECURITY_REVIEW.md) · [DEPLOYMENT.md](file:///Users/shatakshidubey/Documents/TokenPilot/DEPLOYMENT.md) · [KNOWN_LIMITATIONS.md](file:///Users/shatakshidubey/Documents/TokenPilot/KNOWN_LIMITATIONS.md)
