# TokenPilot — Project Retrospective (`RETRO.md`)

**Date:** 2026-12-22  
**Format:** Five assignment reflection prompts (150–400 words each). Grounded strictly in verified build history and measured results.

---

## 1. What went well, and which decisions saved the most time?

Separating the deterministic calculation engine (`src/lib/cost-engine/`) from both the pricing catalog (`src/lib/pricing/`) and React UI paid off immediately across every later phase. Because calculations ran as pure TypeScript functions using `decimal.js`, we could verify all 18 models across 6 task categories, hand-check provider-specific caching/batch math, and enforce exact conservation invariants (`baseline − savings = optimized`) in milliseconds with zero network mocking or database setup. That isolation also let us build Phase 7's dashboard and Phase 9's Markdown/JSON/Copy exporters directly on top of a single shared contract without duplicating a single formula.

The second high-leverage decision was refusing to hide missing or conditional pricing behind defaults. Catching long-context multipliers (`>272K` on OpenAI, `>100K` on Haiku 5.5), DeepSeek UTC peak/off-peak windows, Gemini hourly cache storage fees, and unconfirmed Mistral regional endpoints early forced clean data modeling (`maxInputTokensPerRequest`, `workloadExecutionPattern`, strict `mistralRegionalEndpoint`) before writing chart code. Finally, adding automated Playwright Chromium and real mobile Lighthouse checks caught concrete production bugs—like mobile horizontal badge overflow, Next.js streaming masking HTTP 404s, Satori crashing on public OG images, and eager Recharts hurting LCP—that pure unit tests would never have surfaced.

---

## 2. What was the hardest technical problem, and how did you solve it?

The hardest technical challenge was guaranteeing financial and security truthfulness across distributed boundaries rather than just making happy-path demos look polished. Financially, preventing double-counting and silently understated conditional costs required modeling a strict sequential pipeline (Step 1 mutually exclusive downgrade vs. routing → Step 2 real cache write/read math on the *chosen* model → Step 3 provider-gated batch stacking, rejecting unverified combinations) alongside per-request long-context checks where averages alone are unsafe. Whenever `maxInputTokensPerRequest` is omitted on a thresholded model, or a DeepSeek workload is recurring/mixed, the engine refuses to emit unqualified savings claims.

On the persistence and sharing side, security reviews caught two subtle real-world bugs after initial implementation passed unit tests. First, two-step PostgREST inserts (`reports` then `workloads`) with a compensating delete were not genuinely atomic; we replaced them with a single-transaction `SECURITY INVOKER` PostgreSQL RPC (`0004_atomic_create_report_rpc.sql`) and verified actual rollback on PostgreSQL 19.0 (PGlite WASM), proving zero orphaned rows on constraint failures. Second, Next.js's streaming `loading.tsx` boundary flushed HTTP 200 before `notFound()` could emit a real HTTP 404 on `/r/[publicId]`, and Satori crashed on multi-child JSX text interpolations for valid public OG images—both fixed only after testing the compiled `next start` server end to end.

---

## 3. What bugs or mistakes surprised you the most?

Three surprises stood out during QA. First, the initial `useSyncExternalStore` integration for `localStorage` drafts caused an infinite re-render loop when `localStorage` held corrupted JSON or threw `SecurityError`, because returning a fresh `{ error }` object each call failed snapshot referential equality. Memoizing a `THROW_SENTINEL` plus an in-memory override resolved it cleanly while keeping edits alive in blocked-storage environments.

Second, a real `375×812` mobile Playwright check caught a `32 px` horizontal overflow (`407/407` vs `375 px`) caused solely by `whitespace-nowrap` on two long caveat `Badge` pills—completely invisible in desktop testing and `jsdom`. Allowing badges to wrap on small screens eliminated overflow across every viewport.

Third, the Phase 10 mobile Lighthouse run revealed `/results` scoring only `80` Performance (`5.0 s` LCP, `0.078` CLS) even though `/` and `/analyze` hit `100`, because Recharts (`461 KB` raw / `129.5 KB` gzipped) loaded eagerly inside the dashboard bundle and the initial 4-card skeleton did not match the empty-state card height. Switching `SpendCharts` to `next/dynamic` (`ssr: false`) with fixed-height placeholders and matching the skeleton height raised `/results` directly to `100` Performance, `0.8 s` LCP, and `0.032` CLS without dropping a single chart.

---

## 4. What would you do differently if starting over?

If starting from day one, I would run the real compiled production server (`next start`) plus Playwright and mobile Lighthouse much earlier—right after Phase 7—rather than waiting until Phase 10/11. Catching the `loading.tsx` HTTP 200 masking bug, the Satori public OG crash, the missing `favicon.ico` 404 console error, and the eager Recharts chunk immediately when each route was authored would have kept every phase's commits cleaner and avoided follow-up fix commits.

I would also install `@electric-sql/pglite` (or local Docker Postgres) at Phase 3 when authoring SQL migrations instead of leaving migrations as text until Phase 8, and make `0003` constraint additions idempotent from the start (`DO $$ ... EXCEPTION WHEN duplicate_object`). Finally, I would split client-safe DTO helpers (`src/lib/export/types.ts`) from `server-only` repository code before adding exporters, provision a free-tier Supabase staging project earlier so live PostgREST RPC serialization and `pgcrypto` extension checks ran continuously alongside local tests, and schedule work across five distinct calendar days from the outset.

---

## 5. What remains unfinished, risky, or worth building next?

Three real gaps remain open and are tracked honestly rather than glossed over. First, **hosted Supabase verification** has not yet run against real project credentials—migrations `0001`–`0004`, atomic RPC rollback, immutability triggers, and `anon`/`authenticated` `[42501]` denials passed `35/35` checks on local PostgreSQL 19.0 (PGlite WASM), and `/r/[publicId]` + OG rendering passed `18/18` checks against a local PostgREST HTTP stub, so a final smoke run on a live Supabase Free project is still required before calling persistence production-ready. Second, **`CUSTOMER_CONVERSATIONS.md`** intentionally remains a blank template awaiting three real 10–15 minute human interviews (never AI-fabricated), and git commits currently span **3 distinct calendar days** (`2026-12-19`, `2026-12-21`, `2026-12-22`) rather than the assignment's `≥5` day target.

Third, a few operational/commercial items remain deliberately gated or deferred: Vercel Hobby keeps promotional Meterline CTAs, lead capture, `leads` writes, Resend email, and AI intake disabled; in-memory rate limiting enforces a strict memory cap per warm instance but is not globally distributed; and minor polish items (one `color-contrast` audit on `/` at A11y `96`, Chrome `inspector-issues` at BP `96`, and `DEPLOYMENT.md` updates once a live URL exists) can be addressed after real user feedback. Next highest-value product additions would be OpenAI/Anthropic CSV usage import and automated price-change diff checks against official provider pricing pages.
