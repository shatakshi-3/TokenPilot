# TokenPilot — Phase 11 QA & Verification Report

**Date:** 2026-12-22  
**Branch:** `main` (unpushed local commits pending review approval)  
**Zero-Budget Status:** Strictly `$0` spent; all Hobby commercial/lead/email/AI flags remain `false`.

---

## 1. Phase 10 Finding Remediation Status

| Finding ID | Severity | Status | Evidence / Resolution |
| :--- | :--- | :--- | :--- |
| **SEC-01** | Medium | **Fixed** | Added enforced `Content-Security-Policy` (no `'unsafe-eval'` in prod; dev-only for HMR) and prod-only `Strict-Transport-Security: max-age=31536000; includeSubDomains` in [next.config.ts](file:///Users/shatakshidubey/Documents/TokenPilot/next.config.ts). Verified in live Playwright E2E against `next start`. |
| **PERF-01** | Medium | **Fixed** | Lazy-loaded `SpendCharts` via `next/dynamic` (`ssr: false`) with fixed `h-[340px]` placeholders and matched `!hydrated` empty-state skeleton height in [results-dashboard.tsx](file:///Users/shatakshidubey/Documents/TokenPilot/src/components/dashboard/results-dashboard.tsx). Mobile Lighthouse `/results` improved **`80 → 100`**, LCP **`5.0 s → 0.8 s`**, CLS **`0.078 → 0.032`**. |
| **SEC-02** | Medium | **Fixed** | Wired `verifyCsrfRequest` (`403` origin / `415` content-type) and `readBoundedJsonBody` (UTF-8 `Buffer.byteLength` cap, `413` on multi-byte overflow) into [handler.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/intake/handler.ts). Regression-tested in [intake.test.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/tests/unit/intake.test.ts). |
| **REL-01** | Low–Medium | **Fixed** | Updated [rate-limit.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/security/rate-limit.ts) to enforce strict FIFO/LRU `maxEntries` eviction even when all keys remain active (`500` active IPs with `maxEntries=100` → `size=100`), and to prefer `x-vercel-forwarded-for` → `x-real-ip` → `x-forwarded-for`. Still documented as best-effort per warm serverless instance (not distributed protection). |
| **DB-01** | Low–Medium | **Fixed** | Added `createTimeoutFetch(SUPABASE_TIMEOUT_MS = 6_000)` using `AbortSignal.timeout` (combined via `AbortSignal.any` if caller passes signal) in [supabase-server.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/db/supabase-server.ts). Regression-tested in [security-reports.test.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/tests/unit/security-reports.test.ts). |
| **DB-02** | Low | **Documented (intentionally preserved)** | Migration `0003_phase8_report_hardening.sql` left untouched to preserve applied-migration history; its two unguarded `ADD CONSTRAINT` checks throw `[42710]` on re-run and must be applied once via standard migration tooling. `0004` is idempotent. |
| **A11Y-01** | Low | **Partially fixed** | Added [icon.svg](file:///Users/shatakshidubey/Documents/TokenPilot/src/app/icon.svg) (eliminated `/favicon.ico` `404` console error; `/` `Best Practices: 96 → 100`), fixed footer `text-muted-foreground/80` contrast, and added `as="h2"` on `CardTitle` (`heading-order` cleared; `/analyze` A11y **`95 → 100`**, `/results` A11y **`94 → 100`**). One minor `color-contrast` item remains on `/` (`A11y: 96`), and Chrome `inspector-issues` reports a minor non-error DevTools issue on `/analyze` and `/results` (`BP: 96`). |
| **SEC-03** | Low | **Partially fixed** | Added explicit embedded-credential (`username`/`password`) rejection to `validateLoopbackOllamaUrl()` in [ollama.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/intake/ollama.ts) and tested it. `PATCH`/`DELETE` `401` (missing cookie) vs `404`/`401` (wrong cookie) behavior left documented as low risk given 128-bit CSPRNG `publicId` values. |
| **OPS-01** | Low | **Deferred to Phase 12** | `DEPLOYMENT.md` finalization (migrations `0001`–`0004`, strict `NEXT_PUBLIC_SITE_URL` warning, Vercel Hobby guide) is scheduled for Phase 12. |

---

## 2. Automated Test & Build Results

- **`npm test` (`vitest run`):** **PASS** — `13` test files, **`87/87` tests passed** *(benign Recharts `width(0)/height(0)` stderr in `jsdom` only; `dashboard.test.tsx` updated for async lazy-loaded `SpendCharts`)*.
- **`npm run typecheck` (`tsc --noEmit`):** **PASS** — `0` errors.
- **`npm run lint` (`eslint`):** **PASS** — `0` errors, `0` warnings.
- **`rm -rf .next && npm run build`:** **PASS** — compiled in `11.4s`, `12/12` static routes (incl. `○ /icon.svg`) + dynamic `ƒ /r/[publicId]`, `ƒ /r/[publicId]/opengraph-image`, and all `/api/*` routes.
- **`npm run test:e2e` (`playwright test`):** **PASS** — **`6/6` Chromium tests passed** (`6.4s`, `0` console/page/CSP errors):
  - `desktop-1280x800`: full `/results → /analyze → /results` flow, lazy-loaded 4 Recharts SVGs (`492×256` / `492×224`), `overflow=1280/1280`; `/r/bad!` HTTP `404` + `noindex, nofollow` + generic PNG `no-store`; CSP/HSTS headers, `/icon.svg`, keyboard `Tab` focus.
  - `mobile-375x812`: full flow, lazy-loaded 4 Recharts SVGs (`293×256` / `293×224`), `overflow=375/375`; `/r/bad!` HTTP `404` + `noindex, nofollow` + generic PNG `no-store`; CSP/HSTS headers, `/icon.svg`, keyboard `Tab` focus.
- **`npm audit`:** **PASS** — `found 0 vulnerabilities`.
- **`.next/static/` secret scan:** **CLEAN** — `0` matches for `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `manage_token_hash`.
- **Migrations `0001`–`0004`:** Untouched (verified via Git history; no schema changes in Phase 11).

---

## 3. Mobile Lighthouse Results (Before → After)

**Methodology:** Real Lighthouse CLI (mobile form factor, `--headless=new --no-sandbox`) via Google Chrome against production `next start` (`NODE_ENV=production`). *Note: `INP` is a field/real-interaction metric not measured in synthetic non-interactive Lighthouse runs (TBT is reported instead).*

| Route | Perf (Target ≥85) | A11y (Target ≥90) | BP (Target ≥90) | SEO | FCP | LCP | TBT | CLS |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`/`** | `100` → **`100`** ✅ | `96` → **`96`** ✅ | `96` → **`100`** ✅ | `100` | `0.9 s` | `0.9 s` | `10 ms` | `0` |
| **`/analyze`** | `100` → **`100`** ✅ | `95` → **`100`** ✅ | `96` → **`96`** ✅ | `100` | `0.8 s` | `0.8 s` | `0 ms` | `0` |
| **`/results`** | `80` → **`100`** ✅ | `94` → **`100`** ✅ | `96` → **`96`** ✅ | `100` | `0.8 s` | `5.0 s` → **`0.8 s`** | `20 ms` | `0.078` → **`0.032`** |

All three routes meet or exceed every target (`Perf ≥ 85`, `A11y ≥ 90`, `BP ≥ 90`).

---

## 4. Live Hosted Supabase Verification & Remaining Risks
- **Live Hosted Supabase Integration (`2026-12-22` — `12/12` checks passed, distinct from local mocked Vitest/Playwright runs):** After the user applied `0001`–`0004` to their hosted Supabase Free project and configured `.env.local` (no code, migration, commit, or push changes made), live verification against production `next start` passed `12/12` checks:
  1. `.env.local` safe inspection (Hobby flags `false`) & valid Supabase URL/service-role config.
  2. `npm test` (`87/87`), `typecheck` (`0`), `lint` (`0`), `next build` (`12/12` static + dynamic routes).
  3. Local `next start` health check (`databaseConfigured: true`), `POST /api/reports` (`201`, `$400.00` baseline, `isPublic: false`, scoped `HttpOnly; SameSite=Lax; Secure` cookie).
  4. Direct `supabase-js` verification of persisted `public.reports` + `public.workloads` rows.
  5. Private access (`404` unauth API/wrong cookie/`/r/[publicId]`, `200` owner API), public sharing (`PATCH` → `200` API, `/r/[publicId]` `200`, `45,776` B PNG OG), revocation (`PATCH { isPublic: false }` → `404` page, `no-store` OG), `DELETE` (`401` without cookie, `200` + `Max-Age=0` with cookie), zero exposure of `rawToken`/`manage_token_hash`/internal UUID/`privateNotes`, verified test-row cleanup (`0` rows left), and `503 database_unavailable` + safe `/r` fallback on blank Supabase env.
- **Live Deployment (`https://token-pilot-blue.vercel.app/`):** Deployed on Vercel with cost analysis, optimization recommendations, charts, report downloads, Supabase saving/sharing, and Brevo test-inbox email delivery verified.
- **Live local Ollama binary:** Not installed locally; mocked `fetch` tests cover validation/timeouts/errors.
- **`leads` table / Meterline promo CTA:** Intentionally excluded from this submission and disabled (`false`).
- **GitHub Actions CI (`.github/workflows/ci.yml`):** Latest run `#51370129809` (`44de1ef`) completed with `conclusion: "success"`.
- **In-memory rate limiting:** Strict memory cap now enforced per warm instance, but not globally distributed across serverless instances.
- **Minor polish items:** One remaining `color-contrast` item on `/` (`A11y 96`), Chrome DevTools `inspector-issues` notice on `/analyze` and `/results` (`BP 96`), and `eslint@9.39.5` pinned for `eslint-config-next`.
