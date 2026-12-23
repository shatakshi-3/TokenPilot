# TokenPilot — Phase 10 Security, Performance & Integration Review

**Review Date:** 2026-12-22  
**Reviewed Commit:** `9283e9d` (`main`, synchronized with `origin/main`)  
**Scope:** Cross-phase security review, hosted Supabase readiness, performance profiling & mobile Lighthouse audit, failure handling / DB degradation, dependency & deployment config review. **Zero feature/UI changes made in Phase 10.**

---

## 1. Executive Summary

No **Critical** or **High** exploitable vulnerabilities remain in the reviewed codebase. Static secret scanning of `.next/static/` found **0 leaked server secrets**, `npm audit` reported **0 vulnerabilities** across 636 packages, `src/` contains **0 `console.*` logs**, **0 `SELECT *` queries**, and **0 `dangerouslySetInnerHTML`/`eval` sinks**, and all Phase 8/9 authorization, CSRF, cookie, and public-report isolation controls passed prior verification.

Phase 10 identified **9 prioritized defects / readiness gaps** (`3 Medium`, `6 Low`), including a real **mobile performance miss on `/results` (Lighthouse `80`, below target `85`)**, missing **CSP/HSTS headers** (contradicting `ARCHITECTURE.md`), and **`SlidingWindowRateLimiter` active-IP map growth**. All items include exact file paths and reproducible evidence for remediation in Phase 11 (or before hosted Supabase activation).

---

## 2. Prioritized Defect List

| ID | Severity | Area | Finding & Exact Evidence | Reproducible Proof / Impact | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | **Medium** | Security Headers | **`Content-Security-Policy` (CSP) and `Strict-Transport-Security` (HSTS) are missing** from [next.config.ts](file:///Users/shatakshidubey/Documents/TokenPilot/next.config.ts) despite [ARCHITECTURE.md](file:///Users/shatakshidubey/Documents/TokenPilot/ARCHITECTURE.md) §7 claiming a strict CSP is configured. | Live `GET /` response headers on `next start` contained `x-content-type-options`, `referrer-policy`, `x-frame-options`, `permissions-policy`, and **no** `content-security-policy` or `strict-transport-security`. | Add a Next.js-compatible CSP (`default-src 'self'`, `script-src 'self' 'unsafe-inline'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `connect-src 'self'`, `frame-ancestors 'none'`) and HSTS in production (`max-age=31536000; includeSubDomains`). |
| **PERF-01** | **Medium** | Mobile Performance | **`/results` mobile Lighthouse Performance = `80` (below PDF target `≥ 85`)**, LCP **`5.0 s`**, CLS **`0.078`**. | Real Chrome mobile Lighthouse run against production `next start`: `11wgvzj7v5bqg.js` (Recharts) is **`461 KB` raw (`129.5 KB` gzipped)** and loads eagerly before hydration swaps the skeleton card. | Lazy-load `SpendCharts` via `next/dynamic` (`ssr: false`) and match loading-skeleton height to eliminate CLS and reduce initial `/results` JS. |
| **SEC-02** | **Medium** | API Hardening (`POST /api/intake`) | [handler.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/intake/handler.ts) lacks CSRF/Origin + `Content-Type: application/json` checks and checks `rawText.length` (UTF-16 chars) instead of `Buffer.byteLength(rawText, "utf8")` (`MAX_BODY_BYTES = 16_384`). | Multi-byte UTF-8 input passes `rawText.length <= 16_384` up to ~64 KB UTF-8; cross-origin form POST reaches handler when `ENABLE_AI_INTAKE=true`. **Mitigated on Hobby** because `ENABLE_AI_INTAKE=false` returns `503` immediately. | Reuse `verifyCsrfRequest()` and `readBoundedJsonBody()` from `src/lib/security/` inside `handleIntakePost`. |
| **REL-01** | **Low–Medium** | DoS / Rate Limiting | [rate-limit.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/security/rate-limit.ts) `pruneIfNeeded()` only evicts *expired* keys (`active.length === 0`). Also `getClientIp()` trusts the first IP of `x-forwarded-for`. | Verified with Node repro: **2,500 distinct active IPs inside one 10-min window grew `hits` to `2,500`** even with `maxEntries = 1000`. Clients behind permissive proxies can spoof `x-forwarded-for` to evade IP quotas. | Evict oldest entries (FIFO/LRU) when `hits.size > maxEntries` even if unexpired; prefer platform-verified header (`x-vercel-forwarded-for` on Vercel) before falling back to `x-forwarded-for`. |
| **DB-01** | **Low–Medium** | Hosted Supabase Readiness | [supabase-server.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/db/supabase-server.ts) configures **no HTTP `fetch` timeout** on `createClient()`. | If a paused Supabase Free DB stalls while waking from 7-day inactivity, `POST`/`GET /api/reports` hangs until serverless timeout instead of failing fast to `503 database_unavailable`. | Pass a custom `global.fetch` wrapper using `AbortSignal.timeout(5000)` (or `8000`) to `createClient()`. |
| **DB-02** | **Low** | Migration Hygiene | [0003_phase8_report_hardening.sql](file:///Users/shatakshidubey/Documents/TokenPilot/supabase/migrations/0003_phase8_report_hardening.sql) uses unguarded `ADD CONSTRAINT` for `chk_workloads_max_gte_avg_input` and `chk_workloads_custom_price_pair`. | Verified on PostgreSQL 19.0 (PGlite): re-running `0003` raises `[42710] already exists`. Apply strictly once via migration runner. | Leave `0003` untouched once versioned; document in `DEPLOYMENT.md` runbook (already noted in `DATABASE_SCHEMA.md` & `KNOWN_LIMITATIONS.md`). |
| **A11Y-01** | **Low** | Accessibility & Best Practices | Missing `/favicon.ico` triggers console `404` (`Best Practices: 96`); `text-muted-foreground/80` = `4.41:1` contrast (just below AA `4.5:1`); `<h3>` used below `<h1>` on `/analyze` and `/results` (`A11y: 94–95`). | Verified by Chrome mobile Lighthouse JSON output: `GET /favicon.ico → 404`; `#6a7686` on `#f8fafc` (`4.41:1`); `<h3>` in `CardTitle` without preceding `<h2>`. | Add `src/app/icon.svg`, switch `text-muted-foreground/80` to `text-muted-foreground`, and pass `as="h2"` or insert section `<h2>` headings on `/analyze` and `/results`. |
| **SEC-03** | **Low** | Auth Consistency / Hygiene | On `PATCH`/`DELETE /api/reports/[publicId]`, missing cookie returns `401` before DB lookup while an incorrect cookie queries DB and returns `404` (missing) vs `401` (mismatch). Also [ollama.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/intake/ollama.ts) `validateLoopbackOllamaUrl()` strips userinfo via `.origin` but doesn't explicitly reject `user:pass@`. | Minor theoretical existence oracle for callers with a wrong cookie guessing 128-bit CSPRNG `publicId` values; `ollama.ts` only runs locally when `ENABLE_AI_INTAKE=true`. | Optionally return `401` uniformly on invalid token for non-owners or document as accepted low risk. Add `if (parsed.username \|\| parsed.password) throw` to `validateLoopbackOllamaUrl`. |
| **OPS-01** | **Low** | Deployment Docs / Config | [DEPLOYMENT.md](file:///Users/shatakshidubey/Documents/TokenPilot/DEPLOYMENT.md) is still the `2026-12-19` Phase 0 draft (pre-migrations `0003`/`0004`, missing strict `NEXT_PUBLIC_SITE_URL` CSRF warning). Also `eslint@9.39.5` is outdated (`10.17.0` available, pinned for `eslint-config-next`). | Deploying without setting `NEXT_PUBLIC_SITE_URL=https://<project>.vercel.app` causes **all** `POST`/`PATCH`/`DELETE /api/reports` requests to return `403 csrf_rejected` and OG URLs to emit `http://localhost:3000`. | Finalize `DEPLOYMENT.md` in Phase 12 with migrations `0001`–`0004`, strict `NEXT_PUBLIC_SITE_URL` requirement, and hosted Supabase verification checklist. |

---

## 3. Cross-Phase Security Audit Checklist

- **Authorization & RLS:** `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS; primary boundary is explicit server-side repo enforcement (`verifyManageToken` with `crypto.timingSafeEqual` + atomic `WHERE id = ... AND manage_token_hash = ...` + allowlisted `PUBLIC_REPORT_COLUMNS` / `toPublicReportDto`). RLS + `revoke all` + `public_reports` (`security_invoker = true`) act as defense in depth.
- **Cookies:** `tp_mgr_<publicId>`, 256-bit CSPRNG raw token, SHA-256 hex stored in Postgres only, `HttpOnly; SameSite=Lax; Path=/api/reports/<publicId>; Max-Age=31536000` (`Secure` in prod/HTTPS), duplicate cookie-tossing fails closed. Never stored in `localStorage`, URLs, JSON, or logs.
- **CSRF:** `/api/reports` (`POST`) and `/api/reports/[publicId]` (`PATCH`/`DELETE`) validate `Origin` / `Referer` / `Sec-Fetch-Site` strictly against `NEXT_PUBLIC_SITE_URL` (ignoring `Host` / `X-Forwarded-Host`), reject `Origin: null`, embedded userinfo, paths on `Origin`, `cross-site`, and non-JSON `POST`/`PATCH` (`415`).
- **Public Report Exposure:** `/r/[publicId]` uses `getPublicReportOnly()` exclusively, returns true HTTP `404` on private/missing/deleted/invalid reports, sends `X-Robots-Tag: noindex, nofollow` + `robots: noindex, nofollow, nocache`, and serves generic `no-store` OG PNGs for non-public states. Public-to-private transitions take effect immediately on both page and OG endpoints.
- **Secrets & Logging Scan:**
  - `.next/static/` scan for `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY`, `manage_token_hash`: **0 matches**.
  - `src/` scan for `console.log`, `console.error`, `console.warn`, `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `SELECT *`: **0 matches**.
  - Tracked env/key files: `.env.example` only (placeholders).
- **Transactional Email (`POST /api/reports/[publicId]/email`):** Gated behind `ENABLE_TRANSACTIONAL_EMAIL=false`; requires valid `manage_token` owner cookie, strict `NEXT_PUBLIC_SITE_URL` CSRF + `application/json`, per-IP rate limiting (5 req / 10 min), `2_048`-byte body limit, `8_000` ms timeout, server-side `isPublic === true` check immediately before sending, HTML-escaped public-only content (no tokens, internal IDs, or private notes), server-locked sender, and `EMAIL_TEST_RECIPIENT` restriction in test mode. Brevo errors are mapped to generic browser-safe messages without exposing API keys or upstream payloads.
- **Hobby Flags & Zero-Budget Compliance:** `ENABLE_METERLINE_CTA=false`, `ENABLE_LEAD_CAPTURE=false`, `ENABLE_TRANSACTIONAL_EMAIL=false`, `ENABLE_AI_INTAKE=false` default safely to `false`. External paid LLM API budget remains strictly **`$0`**.

---

## 4. Hosted Supabase Integration Readiness

| Requirement | Status | Notes |
| :--- | :--- | :--- |
| Migrations `0001`–`0004` syntax & order | **Verified locally** (PostgreSQL 19.0 / PGlite 0.6.4) | `35/35` checks passed including real atomic RPC rollback & trigger immutability |
| `pgcrypto` extension | **Pending hosted Supabase** | Not bundled in PGlite core WASM; standard on hosted Supabase Postgres |
| PostgREST HTTP RPC (`create_report_with_workloads`) | **Pending hosted Supabase** | Tested with local PostgREST stub for `/r/[publicId]` & `supabase-js`; live RPC HTTP round-trip untested |
| Supavisor / cold-start timeout | **Gap (`DB-01`)** | Add `AbortSignal.timeout` wrapper to `supabase-server.ts` before relying on paused Free tier |
| Env variable safety | **Ready** | Strict `NEXT_PUBLIC_SITE_URL` must match exact Vercel deployment origin (`OPS-01`) |
| `0002_leads_disabled.sql` | **Inactive on Hobby** | Do not apply/write on Vercel Hobby |

---

## 5. Performance Profiling & Mobile Lighthouse Measurements

Measured with **real Lighthouse (mobile form factor)** via headless Google Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`) against the production `next start` build (`9283e9d`).

| Route | Perf | A11y | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index | Target Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `/` | **100** | **96** | **96** | **100** | 0.9 s | 0.9 s | 0 ms | 0 | 0.9 s | **Meets all PDF targets** (`Perf ≥ 85, A11y ≥ 90, BP ≥ 90`) |
| `/analyze` | **100** | **95** | **96** | **100** | 0.8 s | 0.8 s | 0 ms | 0 | 0.8 s | **Meets all PDF targets** |
| `/results` (empty) | **80** | **94** | **96** | **100** | 0.8 s | **5.0 s** | 70 ms | **0.078** | 0.8 s | **Perf below target `85` (`PERF-01`)** |

**Client bundle breakdown (`.next/static/` = `2.2 MB` total raw):**
- `11wgvzj7v5bqg.js` (Recharts): `461 KB` raw (**`129.5 KB` gzipped**)
- `2in6m9lndxj1-.js` (Next.js shared): `444 KB` raw (**`139.2 KB` gzipped**)
- `428u6x_e0_uo9.css` (Tailwind v4): `43 KB` raw (**`9.0 KB` gzipped**)

---

## 6. Dependency & Audit Status

- **`npm audit --json`:** **`0 vulnerabilities`** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`; `111` prod + `477` dev = `636` total).
- **`npm outdated` (non-blocking, no upgrades applied in Phase 10):**
  - `@hookform/resolvers`: `7.0.22` → `7.0.24` (patch)
  - `lucide-react`: `0.511.0` → `1.95.0` (major)
  - `eslint`: `9.39.5` → `10.17.0` (major — keep pinned for `eslint-config-next`)
  - `typescript`: `5.9.3` → `7.1.2` (major — evaluate carefully before upgrading)
  - `@types/node`: `22.20.8` → `26.6.12` (major — keep matching Node 22/24 runtime)

---

## 7. Failure Handling & Degradation Summary

- **Supabase unconfigured:** Landing, analyzer, cost engine, dashboard, Recharts, Markdown/JSON/print/copy exports, and `localStorage` drafts remain 100% functional; `/api/reports*` returns `503 database_unavailable`; `/r/[publicId]` renders safe unavailable state.
- **Supabase HTTP `500`:** Verified with PostgREST stub — zero secret/error-text leakage; OG image falls back to generic `no-store` PNG.
- **Ollama unavailable / disabled (`ENABLE_AI_INTAKE=false`):** Manual entry remains primary; `/api/intake` returns `503 ai_unavailable`.
- **Blocked/full/corrupted `localStorage`:** Memoized `THROW_SENTINEL` + `inMemoryOverride` fallback keeps analyzer and dashboard stable with clear error state.
