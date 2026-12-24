# TokenPilot — Build Log

> Format follows the assignment PDF requirement: one entry per day for all 6 days (`## Day X — YYYY-MM-DD`). Honest entries only; verified against workspace state and git history.

## Day 1 — 2026-12-19
**Hours worked:** 4.0
**Shipped today:** Completed Phase 0 (workspace inspection, zero-budget audit, PDF-aligned `PRD.md`, `FREE_TIER_AUDIT.md`, `KNOWN_LIMITATIONS.md`, `DEPLOYMENT.md` draft). Completed Phase 1 (`ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `COST_ENGINE.md`) incorporating all 5 clarifications and 4 conditional-approval updates (server-side authorization over `service_role`, `public_reports` `security_invoker = true`, `stackableWithPromptCaching` compatibility gate, 10k reports/day marked theoretical). Completed Phase 2 (Next.js `16.5.3` + TS + Tailwind v4 + Radix primitives + landing page + `/methodology`, `/privacy`, `/terms`, `/api/health`). Initialized Git repo and committed Phase 0–2 baseline (`a3e8559`). Completed **Phase 3 — Workload Analyzer, Migrations, Deterministic Cost Engine & Automated Tests**: upgraded `zod` to `4.6.7` (resolved `GHSA-mrhx-c7xc-m3w5`; `0 vulnerabilities`), installed `decimal.js`, `react-hook-form`, `@hookform/resolvers`, `vitest`, authored `supabase/migrations/0001_initial_schema.sql` & disabled `0002_leads_disabled.sql`, built `src/lib/pricing/` types/lookup + 18-model pending Phase 5 catalog (no invented prices), built complete deterministic `src/lib/cost-engine/`, built shared Zod v4 validation (`src/lib/validation/workload.ts`), built full responsive Workload Analyzer UI (`WorkloadForm`, `WorkloadWorkspace` with CRUD, duplicate, accessible delete confirmation, `useSyncExternalStore`-backed `localStorage` draft persistence, and deterministic review summary), and wrote 15 passing Vitest unit tests (`cost-engine.test.ts` + `validation.test.ts`).
**Learned:** Upgrading to `zod@4.6.7` resolved the high-severity advisory with zero breaking changes to our schemas. Using `useSyncExternalStore` for `localStorage` draft hydration cleanly satisfied React 19 strict `react-hooks/set-state-in-effect` and provided cross-tab sync. Moving ID generation to module scope resolved `react-hooks/purity`. Using `import.meta.dirname` in `vitest.config.mts` removed Vite's CJS loader warning.
**Stuck on:** Waiting for user review and approval of Phase 3 before beginning Phase 4 (optional local Ollama plain-English extraction). Official provider pricing verification remains scheduled for Phase 5; `CUSTOMER_CONVERSATIONS.md` remains pending 3 real user-conducted interviews.
**Tomorrow:** Upon approval, begin Phase 4 (optional local Ollama extraction adapter with Zod validation, editable confirmation, inferred badges, and graceful fallback).

---

### Phase 3 Verification & Status Note
- **Git History:** Root commit `a3e8559` (Phase 0–2 baseline) + Phase 3 Conventional Commit on `main`.
- **Checks Executed:**
  - `npm test` (`vitest run`): **PASS** (`2` test files, `15/15` tests passed)
  - `npm run typecheck` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run lint` (`eslint`): **PASS** (`0` errors, `0` warnings)
  - `npm run build` (`next build`): **PASS** (`8/8` static routes + dynamic `/api/health`)
  - `npm audit`: **PASS** (`0 vulnerabilities` — `GHSA-mrhx-c7xc-m3w5` resolved via `zod@4.6.7`)
- **Disabled on Hobby:** `ENABLE_METERLINE_CTA=false`, `ENABLE_LEAD_CAPTURE=false`, `ENABLE_TRANSACTIONAL_EMAIL=false`, `ENABLE_AI_INTAKE=false`, `0002_leads_disabled.sql` inactive.
- **Not Started (By Scope):** Ollama Intake (Phase 4), Verified Official Pricing Registry & `PRICING_SOURCES.md` / `MODEL_TIERS.md` (Phase 5), Full Recharts Dashboard (Phase 7), Live Supabase Integration & OG Images (Phase 8/9).
- **Pending User Action:** Review/approve Phase 3; conduct 3 real interviews for `CUSTOMER_CONVERSATIONS.md`.

---

## Day 2 — 2026-12-20
**Hours worked:** 0
**Shipped today:** Day off — no code changes or commits were made on 2026-12-20.
**Learned:** Taking a pause between Phase 3 foundation work and Phase 4–7 implementation kept scope clean, though it compressed subsequent commits into fewer distinct calendar days.
**Stuck on:** No technical blockers; awaiting continuation into Phase 4.
**Tomorrow:** Implement Phase 4 (optional local Ollama intake) and Phase 5 (18-model official pricing registry).

---

## Day 3 — 2026-12-21
**Hours worked:** 2.5
**Shipped today:** Completed **Phase 4 — Optional Local Ollama Plain-English Extraction** (`2ddb1d4`, pushed to `origin/main` — strictly `$0` external paid LLM budget; disabled on Vercel Hobby via `ENABLE_AI_INTAKE=false`). Completed **Phase 5 — Model Pricing Registry**: checked official pricing documentation for all 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq hosted open-weight), populated `src/lib/pricing/catalog.ts` (`PRICING_REGISTRY_VERSION = "2026-12-21-v1"`, 18 models × 6 providers with USD rates, cache write/read rates, min tokens, batch discounts, and conservative `stackableWithPromptCaching` gates), created root `PRICING_SOURCES.md` (exact PDF format) and `MODEL_TIERS.md` (with Arena AI / LMArena & provider source links plus honest judgment notes), updated UI references to show real verification date `2026-12-21`, and added `src/tests/unit/pricing-registry.test.ts` (4 new tests including real end-to-end registry math).
**Learned:** Classic Meta Llama endpoints on Groq shifted to Enterprise/Contact Sales on self-serve plans, so we mapped Groq's published self-serve open-weight models (`qwen3.8-27b`, `gpt-oss-120b`, `gpt-oss-20b`). DeepSeek publishes only 2 active models (`deepseek-v4-pro`, `deepseek-flash`) with Peak vs. Off-Peak rates (2× delta). Only Anthropic explicitly confirms Batch + Prompt Caching stacking (`true`); Groq forbids it (`false`), and OpenAI/Google/Mistral remain conservatively marked `'unverified'` ($0 stacked savings).
**Stuck on:** `ollama` is not installed locally in this environment (live inference untested, mocked tests pass). Waiting on Phase 5 review before beginning **Phase 7 — Results Dashboard** (Phase 6 cost engine core was already built and unit-tested in Phase 3; Phase 6 can be expanded with any extra integration checks if requested before Phase 7).
**Tomorrow:** Upon approval, review/confirm Phase 6 cost-engine completeness and build **Phase 7 — Results Dashboard** (KPI cards, Recharts visualizations, per-line breakdown, top 3 model options, recommendations, honest low-savings state, and illustrative committed-capacity view with Hobby promo CTAs OFF).

### Phase 5 Verification & Status Note
- **Checks Executed:**
  - `npm test` (`vitest run`): **PASS** (`4` files, `27/27` tests passed in `175ms`)
  - `npm run typecheck` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run lint` (`eslint`): **PASS** (`0` errors, `0` warnings)
  - `rm -rf .next && npm run build`: **PASS** (`Compiled successfully in 1997ms`, `9/9` static routes + dynamic `/api/health` and `/api/intake`)
- **Disabled on Hobby:** `ENABLE_AI_INTAKE=false`, `ENABLE_METERLINE_CTA=false`, `ENABLE_LEAD_CAPTURE=false`, `ENABLE_TRANSACTIONAL_EMAIL=false`.
- **Not Started (By Scope):** Full Recharts Dashboard (Phase 7), Live Supabase Integration & OG Images (Phase 8/9), Entrepreneurial Docs (`GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `LANDING_COPY.md`), Final QA/Playwright (Phase 11).

### Phase 6 — Deep Cost Engine Verification & Pricing Integrity Audit (`2026-12-21`)
- **Audit Scope:** Audited all 18 real registry entries in `src/lib/pricing/catalog.ts`, `MODEL_TIERS.md`, and all modules under `src/lib/cost-engine/` (no Phase 7 UI started).
- **Discrepancies Found & Fixed:**
  1. Added exact `apiModelId` field across all 18 entries (`claude-opus-5-5`, `mistral-large-4-0`, `ministral-3b-2512`, `openai/gpt-oss-120b`, etc.).
  2. Added OpenAI 30-min cache-write prices (`$10.00`, `$2.50`, `$0.125` per 1M — previously `null`, which understated cache write overhead).
  3. Corrected OpenAI >272K long-context rule (`2×` input/cache, `1.5×` output).
  4. Corrected Anthropic Opus 5.5 & Sonnet 5.5 context windows (`200K` → `1M`).
  5. Added Gemini hourly cache-storage caveat (`~$1.00/1M/hr`) and `2027-01-12` `1.25×` write shift; added Mistral `+10%` regional caveat; bumped registry to `2026-12-21-v2`.
  6. Hardened `hasUsablePricing()` regex validation, added explicit `RangeError` validation on `EngineOptions` (`routingSplitOverrides`, `cacheWriteFraction`, `committedDiscountPct`), and honored explicit user-supplied custom USD overrides (flagged `user_provided`).
- **Tests Added:** `src/tests/unit/phase6-audit.test.ts` (9 real-registry integration, compatibility, hand-calc, malformed-record, and snapshot-immutability tests) + `src/tests/unit/phase6-conditional.test.ts` (8 per-request long-context, DeepSeek UTC/execution-pattern, and Mistral config tests). Total: `6` files, `44/44` tests.
- **Final Phase 6 Blocker Resolution (`2026-12-21-v4`):** Added per-request `maxInputTokensPerRequest` + optional `longContextRequestSharePct` and `applyLongContextPricing()` (OpenAI `2×/1.5×`, Haiku `5×`) so averages below thresholds never prove short-context eligibility and oversized requests never bill at short-context rates; restricted DeepSeek single-timestamp off-peak checks strictly to `workloadExecutionPattern: "single-timestamp"` (recurring/mixed/unknown stay conservative Peak); hardened `normalizeMistralRegionalConfig()` so missing/invalid deserialized values remain `"unconfirmed"`; added regression tests in `src/tests/unit/phase6-conditional.test.ts`. Pushed `799a542..7417499` to `origin/main`.

### Phase 7 — Results Dashboard (`2026-12-21`)
- **Built:** Installed `recharts` + `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` (`0 vulnerabilities`). Exposed additive `baselineInputCostUsd` / `baselineOutputCostUsd` on `LineOptimizationResult` and `PortfolioReport.totals` (no math pipeline changes). Extracted shared `src/lib/storage/draft.ts` (caught & fixed a real `useSyncExternalStore` infinite-loop bug on corrupted `localStorage` JSON during component testing!). Built optional `maxInputTokensPerRequest` / `longContextRequestSharePct` inputs in `WorkloadForm`, linked `/analyze` → `/results`, added `Results` link in header/footer, and created responsive accessible dashboard modules (`ExecutiveSummary`, `SpendCharts` with 4 Recharts charts + Provider/Model toggle, `LeverBreakdown` with stacking table + visually separated illustrative 20% Meterline card with NO promo CTA/lead form on Hobby, `WorkloadRecommendations` with top 3 options + qualification/override badges + warnings, `PricingTransparency`, and `ResultsDashboard` with loading/empty/error/partial-data states).
- **Tests Added:** `src/tests/components/dashboard.test.tsx` (7 React Testing Library tests covering empty, corrupted-JSON error, oversized/blocked `localStorage` error caching, accurate baseline/Meterline/no-CTA, zero-savings, partial-missing/overrides/unqualified warnings, and stacking/accessible toggle) + `src/tests/unit/format.test.ts` (3 `$1,000` conservation-rounding tests) + `e2e/smoke.spec.ts` (Playwright Chromium desktop `1280×800` & mobile `375×812`).
- **Pre-Push Real-Browser Gate Findings & Fixes:**
  - Fixed conservation-equation display-rounding discrepancy with `formatUsdExact()` / `formatConservationEquation()` (consistent 2 decimals, or 4 decimals when sub-cent digits appear).
  - Installed `@playwright/test` + Chromium (`0 vulnerabilities`) — no Chrome remote debugging needed.
  - Real mobile browser (`375×812`) caught a real **32px horizontal overflow** (`407/407`) caused by `whitespace-nowrap` on two long `Badge` pills — fixed in `src/components/ui/badge.tsx` (`max-w-full whitespace-normal sm:whitespace-nowrap`). Re-verified exact `overflow=375/375` on mobile and `1280/1280` on desktop with `0` console/page errors and all 4 Recharts SVGs rendered cleanly!
- **Final Verification:** `npm test` (`8` files, `54/54`), `npm run typecheck` (`0` errors), `npm run lint` (`0` errors/warnings), `npm run build` (`10/10` static routes), `npm run test:e2e` (`2/2` Chromium desktop+mobile passed), `npm audit` (`0 vulnerabilities`).

---

## Day 4 — 2026-12-22
**Hours worked:** 2.0
**Shipped today:** Completed **Phase 8 — Database Persistence & Report Management** (`main`, unpushed pending review):
- Installed `@supabase/supabase-js` (`0 vulnerabilities`).
- Added forward migration `supabase/migrations/0003_phase8_report_hardening.sql` (preserving `0001` & `0002`): fails existing rows closed (`is_public = false`) and changes default to `false`, adds Phase 6 `workloads` conditional-pricing/custom-price columns, and adds `content_hash` + `BEFORE UPDATE` immutability trigger on `pricing_snapshots`.
- Built `src/lib/security/manage-token.ts` (256-bit CSPRNG token, SHA-256 hex storage, `crypto.timingSafeEqual`, scoped `HttpOnly; SameSite=Lax; Path=/api/reports/<publicId>` cookies with `Secure` in prod/HTTPS), `src/lib/security/csrf.ts` (strictly uses configured `NEXT_PUBLIC_SITE_URL`, never `Host`/`X-Forwarded-Host`, rejects `cross-site`/`null`/non-JSON), and `src/lib/security/http-errors.ts` (bounded JSON reader + safe error responses).
- Built `src/lib/validation/report.ts`, `src/lib/reports/types.ts`, `src/lib/db/supabase-server.ts`, `src/lib/db/reports-repo.ts` (explicit column allowlists, immutable/idempotent snapshot check returning `409` on drift, orphan rollback, repo-enforced private/public & owner authorization), `src/lib/reports/handlers.ts`, `src/app/api/reports/route.ts`, `src/app/api/reports/[publicId]/route.ts`, non-secret `src/lib/storage/saved-reports.ts`, and `src/components/dashboard/save-report-panel.tsx` (wired into `/results`).
- Added unit, integration (mocked Supabase), and component tests covering unauthorized/cross-owner access, CSRF/Host spoofing, cookie attributes, immutable snapshot drift, public field allowlisting against poisoned PII columns, rollback, recovery, and offline fallback.
**Learned:** Enforcing ownership and `is_public` directly inside repository methods (plus `manage_token_hash` in `UPDATE`/`DELETE` `WHERE` clauses) prevents accidental leaks even if Route Handlers are refactored later. Separating `content_hash` + DB trigger immutability stops silent historical price drift.
**Stuck on:** Live Supabase Postgres testing requires user-provided free Supabase credentials; Hobby flags (`ENABLE_LEAD_CAPTURE`, `ENABLE_TRANSACTIONAL_EMAIL`, `ENABLE_METERLINE_CTA`, `ENABLE_AI_INTAKE`) remain `false`.
**Tomorrow:** Upon Phase 8 review/approval, push Phase 8 and begin Phase 9 (public `/r/[publicId]` view, dynamic OG PNG, and Markdown/JSON/print exports).

### Phase 8 Security Hardening & Local PostgreSQL Verification (`2026-12-22`)
- **Critical defect fixed:** Replaced separate `reports.insert()` + `workloads.insert()` + unchecked compensating `DELETE` with a single-transaction PostgreSQL RPC (`supabase/migrations/0004_atomic_create_report_rpc.sql`, `SECURITY INVOKER`, `EXECUTE` granted solely to `service_role`, omits `id` and `manage_token_hash`).
- **Additional hardening:** Strict `parseExactOrigin()` and userinfo rejection in `src/lib/security/csrf.ts`; `RAW_MANAGE_TOKEN_REGEX` + duplicate cookie-tossing fail-closed rejection in `src/lib/security/manage-token.ts`; best-effort `GET /api/reports/[publicId]` IP rate limit (`120 req / 10 min / IP`) in `src/lib/reports/handlers.ts`.
- **Real PostgreSQL verification (PGlite 0.6.4 / PostgreSQL 19.0 WASM, scratch harness — no repo dep added):** `35/35` checks passed covering `0001`–`0004`, legacy `is_public = true → false`, default `false`, `trg_pricing_snapshots_immutable` (`P0001`), real transaction rollback (`0` orphaned reports/workloads on `23514` & `22023`), `0004` idempotent re-run, `anon`/`authenticated` `[42501]` denial on all tables/views/RPC, `service_role` `BYPASSRLS`, and `public_reports` column/row filtering. Honestly noted: `pgcrypto` is absent in PGlite core WASM, `0003` re-run throws `[42710]` on unguarded `ADD CONSTRAINT`, and hosted Supabase PostgREST remains pending user credentials.

### Phase 9 — Report Experience, Sharing & Dynamic OG Images (`2026-12-22`)
- **Strict security decision implemented:** `/r/[publicId]` calls `getPublicReportOnly()` exclusively and returns **HTTP `404` (`notFound()`)** for private, deleted, missing, and invalid reports (no `PrivateOwnerLoader`, no cookie-path widening, no existence oracle). Owners load private reports through `/results → Saved Reports → Load`.
- **Built:** `src/lib/reports/share-view.ts` (unified state, `noindex` metadata using configured `NEXT_PUBLIC_SITE_URL`, sanitized OG payloads), `src/lib/export/types.ts` (client-safe sanitized export schema split cleanly from `server-only` DB imports), `src/lib/export/{markdown,json}.ts` (deterministic allowlisted Markdown, JSON, and Copy Summary exporters matching exact conservation rounding), `src/components/reports/{export-actions,shared-report-view,unavailable-report-state}.tsx`, `src/app/r/[publicId]/{page,not-found,opengraph-image}.tsx` (`next/og` `1200×630` PNG: short `300s` cache for public, `no-store` generic PNG for private/error), `metadataBase` in `src/app/layout.tsx`, offline exports mounted on `/results`, share link actions in `SaveReportPanel`, and refined `@media print` styles.
- **Real catches fixed:** Split `src/lib/export/types.ts` out of `share-view.ts` after Turbopack flagged `server-only` crossing into client `ResultsDashboard`; removed `src/app/r/[publicId]/loading.tsx` after Playwright caught Next.js streaming flushing HTTP `200` before `notFound()` could send a true HTTP `404`.
- **Unchanged:** Migrations `0001`–`0004` untouched, Phase 8 authorization intact, Hobby promo/lead/email/AI flags remain `false`.

### Phase 10 — Security, Performance & Integration Review (`2026-12-22`)
- **Audit only (zero feature/UI code changed):** Created `SECURITY_REVIEW.md` with cross-phase security audit, `.next/static/` secret scan (`0` leaks), `src/` dangerous-sink/logging scan (`0` matches), `npm audit` (`0` vulnerabilities across 636 packages), `npm outdated`, hosted Supabase readiness review, and prioritized defect list (`SEC-01`, `PERF-01`, `SEC-02`, `REL-01`, `DB-01`, `DB-02`, `A11Y-01`, `SEC-03`, `OPS-01` — `0` Critical, `0` High, `3` Medium, `6` Low).
- **Real mobile Lighthouse measurements (Chrome headless vs production `next start`):** `/` (`Perf 100, A11y 96, BP 96, SEO 100`), `/analyze` (`Perf 100, A11y 95, BP 96, SEO 100`), `/results` (`Perf 80, A11y 94, BP 96, SEO 100`, LCP `5.0 s`, CLS `0.078` — below `85` target due to eager `461 KB` / `129.5 KB gz` Recharts bundle + hydration swap).
- **Reproducible defects caught:** Missing CSP/HSTS headers in `next.config.ts` (contradicting `ARCHITECTURE.md`); `POST /api/intake` missing CSRF/Content-Type check + UTF-16 length check; `SlidingWindowRateLimiter` growing to `2,500` active IPs despite `maxEntries = 1000`; missing Supabase fetch timeout; missing `/favicon.ico` (`404` console error); `4.41:1` contrast on `text-muted-foreground/80`; `<h3>` directly below `<h1>` on `/analyze` and `/results`.

### Phase 11 — Defect Remediation, Full QA & CI (`2026-12-22`)
- **Commit 1 (`33a38af`):** Enforced CSP (no `'unsafe-eval'` in prod) & prod-only HSTS (`SEC-01`), added CSRF/`Content-Type`/UTF-8 byte-length validation to `POST /api/intake` (`SEC-02`), rejected userinfo in `validateLoopbackOllamaUrl` (`SEC-03`), enforced strict FIFO/LRU `maxEntries` cap + `x-vercel-forwarded-for` preference in `SlidingWindowRateLimiter` (`REL-01`), and added `AbortSignal.timeout(6000)` wrapper to `supabase-server.ts` (`DB-01`).
- **Commit 2 (`94a57e4`):** Lazy-loaded `SpendCharts` via `next/dynamic` (`ssr: false`), matched `!hydrated` empty-state skeleton height (`PERF-01`), added `src/app/icon.svg`, fixed footer contrast, and added `as="h2"` on `CardTitle` (`A11Y-01`).
- **Commit 3:** Expanded Playwright E2E (`6/6` passing incl. CSP/HSTS headers, `/icon.svg`, keyboard `Tab` focus), added `.github/workflows/ci.yml`, `TEST_PLAN.md`, `TESTS.md`, and `QA_REPORT.md`.
- **Verified:** `npm test` (`13` files, `87/87`), `typecheck` (`0` errors), `lint` (`0` errors/warnings), `build` (`12/12` static + dynamic routes), `test:e2e` (`6/6` Chromium), `npm audit` (`0` vulns), `.next/static/` secret scan (`0` matches). Mobile Lighthouse: `/` (`100/96/100/100`), `/analyze` (`100/100/96/100`), `/results` (`100/100/96/100`, LCP `0.8 s`, CLS `0.032` — up from `80`, LCP `5.0 s`).

### Phase 12 — Deployment & Final Documentation (`2026-12-22`)
- **Confirmed CI:** GitHub Actions run `#1` (`51000489917` on `ee11ec2`) completed with `conclusion: "success"`.
- **Finalized root docs:** `DEPLOYMENT.md`, `README.md`, `ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `LANDING_COPY.md`, `CUSTOMER_CONVERSATIONS.md` (honest blank template — 0/3 user-conducted interviews yet, never AI-fabricated), `RETRO.md`, and `CHANGELOG.md`.
- **Remaining deployment gates:** Hosted Supabase Free project verification (`0001`–`0004` live run + `pgcrypto` + PostgREST RPC round-trip) and Vercel Hobby import remain pending user credentials/deployment. Commit history spans 3 distinct calendar days (`2026-12-19`, `2026-12-21`, `2026-12-22`).

### Live Hosted Supabase Integration Verification (`2026-12-22`)
- **Verified (`12/12` checks passed, distinct from local mocked tests; zero commits/pushes, no code/migration/env changes):** After migrations `0001`–`0004` ran on the user's hosted Supabase Free project and `.env.local` was configured (Hobby flags `false`), verified `.env.local` safely, `npm test` (`87/87`), `typecheck` (`0`), `lint` (`0`), `next build` (`12/12`), local `next start` health check, atomic RPC `POST /api/reports` (`201`, `$400.00`, `isPublic: false`, scoped `HttpOnly; SameSite=Lax; Secure` cookie), direct Supabase row persistence (`reports` + `workloads`), public sharing (`200` API & `/r/[publicId]` + `45,776` B PNG OG), private `404` enforcement & immediate `PATCH` revocation (`404` + `no-store` OG), `DELETE` cookie auth (`401` without / `200` + `Max-Age=0` with), zero private/token/ID exposure, verified test-row cleanup (`0` rows remaining), and `503 database_unavailable` offline fallback. Vercel Hobby live deployment verification and `CUSTOMER_CONVERSATIONS.md` (`0/3` interviews) remain pending.

---

## Day 5 — 2026-12-23
**Hours worked:** Not tracked in a timesheet (session-based implementation and audit on 2026-12-23; no fabricated hour count)
**Shipped today:** Verified live Vercel Hobby deployment (`https://token-pilot-blue.vercel.app/`), implemented gated Brevo transactional email (`POST /api/reports/[publicId]/email`, `src/lib/email/brevo.ts`, `src/lib/email/handler.ts`, `src/lib/validation/email.ts`, `SaveReportPanel` Email Link form, 11 mocked unit tests in `src/tests/unit/brevo-email.test.ts`), committed and pushed `44de1ef` to `origin/main`, added 5 genuine application screenshots in `docs/screenshots/`, and completed the 19-part assignment readiness audit.
**Learned:** Brevo allows zero-budget transactional email testing with `EMAIL_TEST_RECIPIENT` isolation without requiring a paid custom domain on Resend; `NEXT_PUBLIC_SITE_URL` must match the exact deployed origin at build time so CSRF and OG canonical URLs resolve to `https://token-pilot-blue.vercel.app`.
**Stuck on:** Local `npm run build` inside the agent sandbox hits `connect EPERM 127.0.0.1:49731` (Turbopack PostCSS worker IPC limitation, works outside sandbox / in CI); live Brevo inbox delivery, demo video link, and 3 real customer interviews remain pending user execution.
**Tomorrow:** Conduct 3 real customer interviews (`CUSTOMER_CONVERSATIONS.md`), record the demo video, and verify live Brevo test-inbox delivery locally or on eligible hosting.

---

## Day 6 — 2026-12-24
**Hours worked:** Not tracked in a timesheet (final submission audit and documentation polish on 2026-12-24)
**Shipped today:** Verified live deployment (`https://token-pilot-blue.vercel.app/` returning HTTP `200` on `/`, `/analyze`, `/results`, `/api/health`), confirmed GitHub About Website URL and CI run `#51370129809` (`44de1ef`, `success`), updated `README.md` with Live Demo link, 5 genuine screenshots, and submission scope notes, and updated `DEPLOYMENT.md`, `KNOWN_LIMITATIONS.md`, `QA_REPORT.md`, `TEST_PLAN.md`, and `ARCHITECTURE.md` to match the live deployed application.
**Learned:** Keeping documentation synchronized with actual deployed features and verified CI runs prevents stale prototype caveats from obscuring working functionality.
**Stuck on:** Two user-owned deliverables remain outside code: completing the remaining 2 customer interviews in `CUSTOMER_CONVERSATIONS.md` (`1/3` completed: Travel & Tourism Company A — Anonymized, Product Management) and recording the demo video.
**Tomorrow:** Record demo video and complete the remaining 2 customer interviews for final submission.
