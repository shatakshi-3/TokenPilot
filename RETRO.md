# TokenPilot — Project Retrospective (`RETRO.md`)

**Date:** 2026-12-23  
**Format:** Five required reflection prompts (150–400 words each), grounded strictly in verified build history and code in this repository.

---

## 1. Hardest Bug and How It Was Diagnosed and Fixed

The most subtle bug appeared during Phase 9 when verifying the public share route `/r/[publicId]`. In Next.js App Router, our unit tests confirmed that `getPublicReportOnly()` returned `null` for private, deleted, or missing reports and that the page component invoked `notFound()`. However, when Playwright hit `/r/bad!` against a real compiled `next start` server, the HTTP response status was `200 OK` instead of `404 Not Found`, even though the rendered page displayed the not-found UI.

We diagnosed the root cause by inspecting the route directory (`src/app/r/[publicId]/`): the presence of `loading.tsx` caused Next.js to stream the loading shell immediately with HTTP status `200` before the async server component resolved and threw `notFound()`. For a security-critical route where private and missing reports must return a strict HTTP `404` without acting as an existence oracle, streaming `200` was unacceptable. Removing `src/app/r/[publicId]/loading.tsx` forced Next.js to resolve `getPublicReportOnly()` before writing response headers. Re-running Playwright against `next start` confirmed true HTTP `404` responses, `X-Robots-Tag: noindex, nofollow`, and generic `no-store` Open Graph fallback images. In parallel, browser testing caught a `useSyncExternalStore` infinite loop on corrupted `localStorage` drafts, fixed by caching a memoized error snapshot instead of allocating fresh objects on every read.

---

## 2. A Decision Reversed During the Project and Why

Two architectural decisions were reversed after deeper security and zero-budget review. First, in Phase 8 we initially persisted reports via two sequential Supabase PostgREST calls (`reports.insert()` followed by `workloads.insert()`) with a compensating `reports.delete()` if workload insertion failed. During the Phase 8 security review, we recognized that a compensating delete is not a database transaction: if the delete itself fails or times out, an orphaned report row remains in PostgreSQL. We reversed that approach and implemented `supabase/migrations/0004_atomic_create_report_rpc.sql`, a single-transaction `SECURITY INVOKER` PostgreSQL RPC (`create_report_with_workloads`) restricted to `service_role`, and verified real rollback (`0` orphaned rows) against PostgreSQL 19.0 (PGlite WASM).

Second, we originally planned transactional report-link emails around Resend (`RESEND_API_KEY` / `EMAIL_FROM`). However, Resend's free tier requires owning and verifying a custom domain to send to external recipients, which conflicted with our strict ₹0 budget. We reversed that choice and implemented the Brevo v3 SMTP API adapter (`src/lib/email/brevo.ts`) behind `ENABLE_TRANSACTIONAL_EMAIL=false` with `EMAIL_TEST_RECIPIENT` test-mode isolation, owner cookie verification, and explicit `isPublic` checks before sending.

---

## 3. How the Intake Prompt Evolved (Actual Problematic Input and Fix)

The natural-language workload extractor (`src/lib/intake/prompt.ts`) evolved significantly before Phase 4 shipped because small local Ollama models (`llama3.2:3b`) tend to guess missing numbers silently, wrap JSON in markdown fences, or invent canonical model IDs and dollar prices. A concrete problematic input pattern is a vague founder description such as:

> *"We run a customer support chatbot with a long system prompt, about 40k calls a month on a GPT-4-class model. Also a nightly email tagger."*

On an earlier prompt draft, two failures occurred with inputs like this: first, the model could emit unverified `model` slugs that do not exist in `src/lib/pricing/catalog.ts` or compute approximate dollar costs in prose; second, because the user never stated `avgInputTokensPerRequest`, `avgOutputTokensPerRequest`, or `repeatedPrefixPercentage`, silent defaults looked indistinguishable from verified user measurements.

We fixed this in `INTAKE_SYSTEM_PROMPT` and `buildIntakeUserPrompt` by: (1) wrapping user text in `<<<USER_WORKLOAD_DESCRIPTION>>>` delimiters to mitigate prompt injection, (2) adding strict Rule #2 forbidding all dollar calculations and price invention, (3) replacing direct catalog IDs with `modelHint` plus deterministic UI matching, (4) requiring every estimated field (such as `avgInputTokensPerRequest` and `repeatedPrefixPercentage` for *"long system prompt"*) to be listed in `inferredFields[]` so `IntakePanel` renders amber `Inferred` badges, and (5) stripping accidental ```` ```json ```` fences in `parseAndValidateExtractionJson()` before Zod v4 validation.

---

## 4. AI Coding Tools Used, Trust Boundaries, and an Actual Error Caught

We used the Antigravity AI coding assistant throughout development for boilerplate scaffolding, React/Tailwind UI components, documentation drafting, and generating Vitest/Playwright test suites. However, we established strict trust boundaries from Phase 0: AI tools were **never** trusted to invent provider prices, fabricate customer interviews, perform financial calculations in production, or self-certify security or build status without running deterministic checks. Every model price in `src/lib/pricing/catalog.ts` was verified against official provider documentation (`PRICING_SOURCES.md`), and all cost math runs deterministically in TypeScript with `decimal.js`.

Automated tests and real-browser runs caught concrete AI-generated bugs multiple times. Most recently, when implementing the Brevo email builder in `src/lib/email/brevo.ts`, the generated `buildReportEmailContent()` helper read `report.baselineMonthlyCost`, `report.optimizedMonthlyCost`, `report.monthlySavings`, and called `report.savingsPercentage.toFixed(1)`—assuming numeric fields from `PortfolioReport` rather than the string fields (`baselineMonthlyCostUsd`, `optimizedMonthlyCostUsd`, `monthlySavingsUsd`, `savingsPercentage: string`) returned by `toOwnerReportDto()`. Running `src/tests/unit/brevo-email.test.ts` immediately caught the `500` `TypeError`, allowing us to align the email builder with `OwnerReportDto` and verify all 11 mocked email tests.

---

## 5. Self-Ratings (1–10) with Reasoning

- **Discipline — 8/10:** Maintained strict zero-budget constraints, feature-flag separation on Vercel Hobby, and honest reporting of incomplete items (`CUSTOMER_CONVERSATIONS.md`, 4 vs. 5 commit days, sandbox Turbopack IPC limits), though work clustered onto 4 calendar days instead of spreading across 5.
- **Code Quality — 9/10:** Isolated deterministic `decimal.js` financial math, Zod v4 validation, server-only DB/email modules, and explicit DTO allowlists cleanly, yielding `0` ESLint warnings, `0` TypeScript errors, and `98/98` passing Vitest tests.
- **Design Sense — 8/10:** Delivered a clear SaaS visual hierarchy (`100` mobile Lighthouse Performance and Accessibility on `/analyze` and `/results` after lazy-loading Recharts), with only minor initial badge-wrapping overflow caught and fixed via mobile Playwright testing.
- **Problem-Solving — 9/10:** Diagnosed and resolved non-trivial issues across layers—including Next.js `loading.tsx` HTTP 200 masking, `useSyncExternalStore` snapshot loops, Satori OG text-child crashes, and atomic Postgres RPC rollbacks.
- **Product Thinking — 8/10:** Balanced transparent, non-double-counted cost estimates and honest caveat warnings with a non-intrusive Meterline narrative, while keeping the core analyzer completely free of login or lead-form friction.
