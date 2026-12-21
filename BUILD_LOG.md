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

## Day 2 — 2026-12-21
**Hours worked:** 1.5
**Shipped today:** Completed **Phase 4 — Optional Local Ollama Plain-English Extraction** (strictly `$0` external paid LLM budget; disabled on Vercel Hobby via `ENABLE_AI_INTAKE=false`). Built Zod v4 intake schemas (`src/lib/validation/intake.ts`), exact extraction system/user prompt (`src/lib/intake/prompt.ts` synced verbatim with new root `PROMPTS.md`), bounded sliding-window IP rate limiter (`src/lib/security/rate-limit.ts`), pluggable adapter interface (`src/lib/intake/adapter.ts`), SSRF-safe loopback-only local Ollama adapter (`src/lib/intake/ollama.ts` — 8s timeout, `format: "json"`, `num_predict: 1024`, zero retries, fence stripping), server handler (`src/lib/intake/handler.ts`) + `POST /api/intake` route, and `IntakePanel` UI wired into `/analyze` with honest unavailable notice when disabled, editable candidate fields, amber **`Inferred`** badges, and explicit human confirmation before entering workloads. Added 8 new Vitest tests (`src/tests/unit/intake.test.ts` + Vitest-only `server-only` stub).
**Learned:** Next.js 16 route files only allow exporting HTTP verb handlers — extracting `handleIntakePost` to `src/lib/intake/handler.ts` keeps route typing clean and unit-testable. Aliasing `server-only` solely inside `vitest.config.mts` preserves strict server-only bundling in Next.js while letting Node tests exercise route handlers directly.
**Stuck on:** `ollama` is not installed locally in this environment, so live inference against a running Ollama model could not be executed — verified via mocked `fetch` tests and documented honestly in `PROMPTS.md` and `KNOWN_LIMITATIONS.md`. Waiting on Phase 4 review before starting Phase 5 (official USD pricing registry verification).
**Tomorrow:** Upon approval, begin **Phase 5 — Model Pricing Registry** (`PRICING_SOURCES.md`, `MODEL_TIERS.md`, and verified USD rates across ≥6 providers × 3 tiers = ≥18 models).

### Phase 4 Verification & Status Note
- **Checks Executed:**
  - `npm test` (`vitest run`): **PASS** (`3` files, `23/23` tests passed — 10 cost engine, 5 workload validation, 8 intake/LLM validation/security)
  - `npm run typecheck` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run lint` (`eslint`): **PASS** (`0` errors, `0` warnings)
  - `rm -rf .next && npm run build`: **PASS** (`9/9` static routes + dynamic `/api/health` and `/api/intake`)
- **Disabled on Hobby:** `ENABLE_AI_INTAKE=false`, `ENABLE_METERLINE_CTA=false`, `ENABLE_LEAD_CAPTURE=false`, `ENABLE_TRANSACTIONAL_EMAIL=false`.
- **Not Started (By Scope):** Verified Official Pricing Registry (Phase 5), Full Recharts Dashboard (Phase 7), Live Supabase Integration & OG Images (Phase 8/9).
