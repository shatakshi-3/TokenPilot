# TokenPilot — Changelog

All notable milestone changes in chronological order (matching real Git history on `main`).

## [Submission Finalization] — 2026-12-23 to 2026-12-24 (`44de1ef`, `0f31593`, `9795c06`, `0b86eb0`)
- Implemented gated Brevo transactional email (`POST /api/reports/[publicId]/email`, `src/lib/email/brevo.ts`, `src/lib/email/handler.ts`, `SaveReportPanel` Email Link UI, `11` mocked unit tests) with owner cookie auth, CSRF, rate limiting, `isPublic` gate, and `EMAIL_TEST_RECIPIENT` test mode.
- Verified live Vercel deployment (`https://token-pilot-blue.vercel.app/`), added 5 genuine screenshots (`docs/screenshots/`), added the Demo Video link in `README.md`, recorded 1 completed customer interview in `CUSTOMER_CONVERSATIONS.md` (`1 of 3`), and finalized `LANDING_COPY.md`.

## [Phase 12] — 2026-12-22 (`9d901d3`, `512110b`)
- Finalized `DEPLOYMENT.md`, `README.md`, `ARCHITECTURE.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `LANDING_COPY.md`, `CUSTOMER_CONVERSATIONS.md`, `RETRO.md`, `CHANGELOG.md`, and recorded `12/12` live hosted Supabase integration checks.

## [Phase 11] — 2026-12-22 (`33a38af`, `94a57e4`, `ee11ec2`)
- Enforced `Content-Security-Policy` (no `'unsafe-eval'` in prod) & prod-only HSTS (`SEC-01`).
- Added CSRF/`Content-Type`/UTF-8 byte-length guards to `POST /api/intake` (`SEC-02`) and credential rejection to `validateLoopbackOllamaUrl` (`SEC-03`).
- Enforced strict FIFO/LRU `maxEntries` cap & `x-vercel-forwarded-for` precedence in `SlidingWindowRateLimiter` (`REL-01`).
- Added `AbortSignal.timeout(6000)` wrapper to Supabase server client (`DB-01`).
- Lazy-loaded Recharts (`SpendCharts`), fixed `/results` empty skeleton CLS, added `src/app/icon.svg`, fixed footer contrast, and added `CardTitle` `as="h2"` (`PERF-01`, `A11Y-01`).
- Verified mobile Lighthouse: `/` `100/96/100/100`, `/analyze` `100/100/96/100`, `/results` `100/100/96/100` (LCP `5.0 s → 0.8 s`, CLS `0.078 → 0.032`).
- Added `.github/workflows/ci.yml`, `TEST_PLAN.md`, `TESTS.md`, `QA_REPORT.md`, and expanded Playwright E2E (`6/6`).

## [Phase 10] — 2026-12-22 (`0ae0a6e`)
- Completed cross-phase security, bundle, dependency, hosted Supabase readiness, and initial mobile Lighthouse audit (`SECURITY_REVIEW.md`).

## [Phase 9] — 2026-12-22 (`99862e0`, `9283e9d`)
- Implemented strict HTTP `404` public-only `/r/[publicId]`, `noindex` metadata, dynamic `next/og` `1200×630` PNG card (`300s` cache public / `no-store` generic fallback), offline Markdown/JSON/Print/Copy exports, client-safe `src/lib/export/types.ts`, and `SaveReportPanel` share actions.
- Fixed Satori multi-child text crash on valid public OG images (`9283e9d`); verified `18/18` live HTTP checks and visually inspected rendered PNGs.

## [Phase 8] — 2026-12-22 (`fbba256`, `e775b2e`)
- Added `@supabase/supabase-js`, `0003_phase8_report_hardening.sql` (private-by-default + fail-closed legacy update + Phase 6 columns + immutable snapshot trigger), `0004_atomic_create_report_rpc.sql` (single-transaction RPC), `manage-token.ts`, `csrf.ts`, `reports-repo.ts`, `/api/reports*`, `SaveReportPanel`, and `GET` IP rate limiting.
- Verified `35/35` checks locally on PostgreSQL 19.0 (PGlite 0.6.4 WASM).

## [Phase 7] — 2026-12-21 (`f661e3b`, `2a8ea40`, `e51907c`)
- Built responsive Results Dashboard with Recharts, conservation-equation rounding fix, `useSyncExternalStore` draft error caching, mobile badge wrapping fix, and initial Playwright E2E suite.

## [Phase 6] — 2026-12-21 (`1e51c01`, `287045f`, `7417499`)
- Audited all 18 registry entries, added exact `apiModelId`, OpenAI cache-write rates, per-request long-context pricing guards, DeepSeek UTC schedule/pattern checks, strict Mistral regional config, and `phase6-audit` / `phase6-conditional` tests.

## [Phases 4–5] — 2026-12-21 (`2ddb1d4`, `799a542`)
- Added optional dev-only local Ollama intake adapter + `PROMPTS.md`, and verified 18-model official USD pricing registry (`PRICING_SOURCES.md`, `MODEL_TIERS.md`).

## [Phases 0–3] — 2026-12-19 (`a3e8559`, `1e0bdbf`, `31f5b9a`, `c3927b4`)
- Completed Phase 0–1 docs (`PRD.md`, `FREE_TIER_AUDIT.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `COST_ENGINE.md`), Next.js 16 foundation, landing page, Workload Analyzer, deterministic cost engine (`decimal.js`), migrations `0001`/`0002`, and `zod@4.6.7` upgrade.
