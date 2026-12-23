# TokenPilot

**TokenPilot** is a deterministic AI/LLM cost optimization platform that helps founders, CTOs, and developers calculate current API spend, evaluate safer model downgrades, routing, prompt caching, and batch discounts without double-counting, and export or share sanitized cost reports. Every calculation runs in pure TypeScript with `decimal.js` and an 18-model official USD pricing registry — strictly **$0 external paid LLM APIs**.

> **Status:** Personal, non-commercial prototype designed for Vercel Hobby (`ENABLE_METERLINE_CTA=false`, `ENABLE_LEAD_CAPTURE=false`, `ENABLE_TRANSACTIONAL_EMAIL=false`, `ENABLE_AI_INTAKE=false`). Hosted Supabase verification is pending live project credentials.

---

## Quick Start

```bash
git clone https://github.com/shatakshi-3/TokenPilot.git
cd TokenPilot
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. TokenPilot works **100% offline** (no database, no paid AI API, no Ollama, no email required) with local browser drafts, Recharts visualizations, and Markdown/JSON/Print/Copy exports.

## Screenshots & Demo

- **Live prototype URL:** *Not deployed yet — see [DEPLOYMENT.md](file:///Users/shatakshidubey/Documents/TokenPilot/DEPLOYMENT.md) for Vercel Hobby setup.*
- **Preview:** Verified locally via Playwright Chromium at `1280×800` desktop & `375×812` mobile (`0` horizontal overflow, `0` console errors) and rendered `next/og` `1200×630` PNG share cards.

## Core Capabilities

- **Multi-Line Workload Analyzer (`/analyze`):** 6 providers × 3 tiers (18 official USD models), per-request long-context distribution (`maxInputTokensPerRequest`), DeepSeek UTC peak/off-peak guards, custom USD price overrides, CRUD + duplicate, `localStorage` draft persistence, and optional dev-only local Ollama extraction (`ENABLE_AI_INTAKE=false` in prod).
- **Deterministic Cost Engine (`src/lib/cost-engine/`):** Pure TypeScript + `decimal.js`, sequential non-double-counting pipeline (model downgrade/routing → prompt caching → provider-gated batch stacking), strict conservation invariant (`baseline − savings = optimized`), and isolated illustrative 20% committed-capacity scenario.
- **Results Dashboard (`/results`):** KPI cards, lazy-loaded Recharts visualizations (`Perf 100`, `A11y 100` mobile Lighthouse), top 3 model options per line, qualification caveats, pricing transparency, and offline Markdown/JSON/Print/Copy exports.
- **Private Persistence & Public Shareable Reports (`/r/[publicId]`):** Optional Supabase PostgreSQL persistence via atomic single-transaction RPC (`0004`), 256-bit CSPRNG `HttpOnly` cookie ownership, strict HTTP `404` on private/missing/deleted/invalid share URLs, `noindex` metadata, and dynamic `next/og` `1200×630` PNG cards.

## Environment Variables

Copy [.env.example](file:///Users/shatakshidubey/Documents/TokenPilot/.env.example) to `.env.local`. Core variables:

- `NEXT_PUBLIC_APP_MODE` (`prototype`) & `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` locally; **exact HTTPS origin required in production** for CSRF & OG URLs)
- Hobby-safe flags (all default `false`): `ENABLE_METERLINE_CTA`, `ENABLE_LEAD_CAPTURE`, `ENABLE_TRANSACTIONAL_EMAIL`, `ENABLE_AI_INTAKE`
- Optional Supabase Free persistence: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- Optional Brevo transactional email (disabled by default; `ENABLE_TRANSACTIONAL_EMAIL=false`): `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `EMAIL_TEST_RECIPIENT` (server-only; automated tests mock Brevo API calls — live API acceptance and inbox delivery require explicit Brevo credentials and test-inbox verification)

See [DEPLOYMENT.md](file:///Users/shatakshidubey/Documents/TokenPilot/DEPLOYMENT.md) for the complete reference.

## Key Architectural Decisions & Trade-Offs

1. **Deterministic TypeScript + `decimal.js` over LLM math:** Guarantees reproducible, zero-hallucination financial estimates at `$0` API spend, at the cost of explicit manual maintenance when provider prices change (`PRICING_SOURCES.md`).
2. **Sequential non-double-counting pipeline + conservative stacking:** Applies caching/batch only on the chosen post-Step-1 model and blocks unverified cache+batch stacking (only Anthropic is `true`; Groq is `false`; others `'unverified'`). Produces more conservative estimates than naive calculators, preventing impossible `>100%` savings claims.
3. **Scoped `HttpOnly` `manage_token` cookies without user accounts:** Enables zero-login report ownership revocation (`SHA-256` + `timingSafeEqual`, `Path=/api/reports/<publicId>`) without building auth; trade-off is permanent loss of edit/delete access if cookies are cleared.
4. **Strict HTTP `404` on `/r/[publicId]` for private reports:** Prevents existence oracles and avoids widening cookie paths or sending management cookies to SSR pages; trade-off is owners load private reports via `/results → Saved Reports → Load`.
5. **Single-transaction PostgreSQL RPC (`create_report_with_workloads`) + immutable snapshots:** Eliminates orphaned report rows from two-step PostgREST inserts and blocks silent historical price drift via SHA-256 `content_hash` + `BEFORE UPDATE` trigger; trade-off is deploying SQL migrations `0001`–`0004` before enabling persistence.

## Testing & Verification

```bash
npm run lint        # ESLint (0 errors, 0 warnings)
npm run typecheck   # tsc --noEmit (0 errors)
npm test            # Vitest: 13 files, 87/87 tests
npm run build       # Next.js 16 Turbopack production build
npm run test:e2e    # Playwright Chromium: 6/6 tests (desktop + mobile)
npm audit           # 0 vulnerabilities
```

## Documentation Index

- Product & GTM: [PRD.md](file:///Users/shatakshidubey/Documents/TokenPilot/PRD.md) · [GTM.md](file:///Users/shatakshidubey/Documents/TokenPilot/GTM.md) · [UNIT_ECONOMICS.md](file:///Users/shatakshidubey/Documents/TokenPilot/UNIT_ECONOMICS.md) · [METRICS.md](file:///Users/shatakshidubey/Documents/TokenPilot/METRICS.md) · [LANDING_COPY.md](file:///Users/shatakshidubey/Documents/TokenPilot/LANDING_COPY.md) · [CUSTOMER_CONVERSATIONS.md](file:///Users/shatakshidubey/Documents/TokenPilot/CUSTOMER_CONVERSATIONS.md)
- Technical & Data: [ARCHITECTURE.md](file:///Users/shatakshidubey/Documents/TokenPilot/ARCHITECTURE.md) · [DATABASE_SCHEMA.md](file:///Users/shatakshidubey/Documents/TokenPilot/DATABASE_SCHEMA.md) · [COST_ENGINE.md](file:///Users/shatakshidubey/Documents/TokenPilot/COST_ENGINE.md) · [PRICING_SOURCES.md](file:///Users/shatakshidubey/Documents/TokenPilot/PRICING_SOURCES.md) · [MODEL_TIERS.md](file:///Users/shatakshidubey/Documents/TokenPilot/MODEL_TIERS.md) · [PROMPTS.md](file:///Users/shatakshidubey/Documents/TokenPilot/PROMPTS.md)
- Quality, Security & Ops: [SECURITY_REVIEW.md](file:///Users/shatakshidubey/Documents/TokenPilot/SECURITY_REVIEW.md) · [TEST_PLAN.md](file:///Users/shatakshidubey/Documents/TokenPilot/TEST_PLAN.md) · [TESTS.md](file:///Users/shatakshidubey/Documents/TokenPilot/TESTS.md) · [QA_REPORT.md](file:///Users/shatakshidubey/Documents/TokenPilot/QA_REPORT.md) · [FREE_TIER_AUDIT.md](file:///Users/shatakshidubey/Documents/TokenPilot/FREE_TIER_AUDIT.md) · [DEPLOYMENT.md](file:///Users/shatakshidubey/Documents/TokenPilot/DEPLOYMENT.md) · [KNOWN_LIMITATIONS.md](file:///Users/shatakshidubey/Documents/TokenPilot/KNOWN_LIMITATIONS.md) · [BUILD_LOG.md](file:///Users/shatakshidubey/Documents/TokenPilot/BUILD_LOG.md) · [RETRO.md](file:///Users/shatakshidubey/Documents/TokenPilot/RETRO.md) · [CHANGELOG.md](file:///Users/shatakshidubey/Documents/TokenPilot/CHANGELOG.md)
