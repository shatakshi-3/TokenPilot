# TokenPilot — Deployment & Operations Guide

**Document Version:** 1.0.0 (Phase 12 — Final)  
**Last Updated:** 2026-12-22  
**Budget Target:** Strictly ₹0 / $0 (no credit card, no custom domain, no paid APIs)

> **CRITICAL — Vercel Hobby Non-Commercial Restriction:**  
> Vercel Hobby is restricted exclusively to **personal, non-commercial use**. Deploy TokenPilot there only as a prototype, learning project, or assignment demonstration. Keep `ENABLE_METERLINE_CTA=false`, `ENABLE_LEAD_CAPTURE=false`, `ENABLE_TRANSACTIONAL_EMAIL=false`, and `ENABLE_AI_INTAKE=false`. Do **not** collect live leads or personal data on Hobby.

---

## 1. Prerequisites & Supported Versions

- **Node.js:** `22.x` LTS (CI baseline in `.github/workflows/ci.yml`) or `24.x` (local dev verified on `v24.14.0`).
- **npm:** `10+` (local verified on `11.9.0`).
- **Optional (Report Persistence & Public Share Links):** Free [Supabase](https://supabase.com/) project (no credit card required).
- **Optional (Local Dev AI Intake Only):** Local [Ollama](https://ollama.com/) binary (`ENABLE_AI_INTAKE=true` on dev workstation only; never required in production).
- **Hosting (Prototype):** Free GitHub account + Vercel Hobby plan (`*.vercel.app` subdomain).

---

## 2. Local Development Setup

```bash
git clone https://github.com/shatakshi-3/TokenPilot.git
cd TokenPilot
npm ci
cp .env.example .env.local
# Default .env.local runs completely offline with USD calculations, charts, and exports.
npm run dev
```

Open `http://localhost:3000`. Verify health endpoint:

```bash
curl -s http://localhost:3000/api/health
```

---

## 3. Environment Variable Reference

All variables are validated once server-side via Zod in [env.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/config/env.ts). Never commit `.env` or `.env.local`; [.env.example](file:///Users/shatakshidubey/Documents/TokenPilot/.env.example) holds placeholders only.

| Variable | Required? | Default / Safe Value | Exposure | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_MODE` | Optional | `prototype` | Public | Shows non-commercial prototype banner when `prototype`. |
| `NEXT_PUBLIC_SITE_URL` | **Required in prod** | `http://localhost:3000` | Public | **Critical:** Trusted origin for CSRF checks, canonical/OG URLs, and `metadataBase`. Must match exact deployed origin (e.g., `https://your-app.vercel.app`) — otherwise `POST`/`PATCH`/`DELETE /api/reports` return `403 csrf_rejected`. |
| `ENABLE_ILLUSTRATIVE_COMMITTED_SCENARIO` | Optional | `true` | Public flag | Displays labeled 20% illustrative committed-capacity math card (no promo CTA). |
| `ENABLE_METERLINE_CTA` | Optional | **`false`** | Public flag | Must remain `false` on Vercel Hobby (disables promotional CTAs). |
| `ENABLE_LEAD_CAPTURE` | Optional | **`false`** | Public flag | Must remain `false` on Vercel Hobby (no lead PII collected). |
| `ENABLE_TRANSACTIONAL_EMAIL` | Optional | **`false`** | Public flag | Must remain `false` on Vercel Hobby (Brevo transactional email disabled). |
| `ENABLE_AI_INTAKE` | Optional | **`false`** | Public flag | Keeps `POST /api/intake` returning `503 ai_unavailable` in production (`$0` paid LLM budget). |
| `METERLINE_SAVINGS_THRESHOLD_USD` | Optional | `1000` | Public | High-savings classification threshold (`>` USD/mo). |
| `LOW_SAVINGS_THRESHOLD_USD` | Optional | `50` | Public | Honest low-savings threshold (`<` USD/mo). |
| `METERLINE_DISCOUNT_PCT` | Optional | `20` | Public | Illustrative committed-capacity discount percentage (`0..90`). |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional (DB) | Unset | Public | Supabase project URL (`https://<ref>.supabase.co`). If omitted, app degrades cleanly to offline mode. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional (DB) | Unset | Public | Kept for reference; direct `anon` access is revoked by RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional (DB) | Unset | **Server-only** | Used strictly inside [supabase-server.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/db/supabase-server.ts) (`server-only`). **Never** expose to client bundles or Git. |
| `OLLAMA_BASE_URL` | Optional (dev) | `http://127.0.0.1:11434` | Server-only | Strictly loopback-validated (`127.0.0.1`, `localhost`, `::1`); credentials rejected. |
| `OLLAMA_MODEL` | Optional (dev) | `llama3.2:3b` | Server-only | Local Ollama model tag. |
| `BREVO_API_KEY` | Optional (Email) | Unset | **Server-only** | Brevo v3 SMTP API key for `POST /api/reports/[publicId]/email` when `ENABLE_TRANSACTIONAL_EMAIL=true`. |
| `BREVO_SENDER_EMAIL` / `BREVO_SENDER_NAME` | Optional (Email) | Unset / `TokenPilot` | **Server-only** | Verified sender address and display name; client requests cannot override the sender. |
| `EMAIL_TEST_RECIPIENT` | Optional (Test mode) | Unset | **Server-only** | When set, restricts email sending strictly to this test inbox and labels emails `[TokenPilot Test]`. |

> **Email Verification Status:** Automated unit tests mock Brevo `POST https://api.brevo.com/v3/smtp/email` responses. Live production email sending and test-inbox delivery have been verified by the project owner via `https://token-pilot-blue.vercel.app/`.

---

## 4. Supabase Free Setup & Migration Order

> **Verification Status (`2026-12-22`):**
> - **Local PostgreSQL (`35/35`):** Migrations `0001`–`0004`, atomic RPC rollback, immutability trigger, and role grants verified locally on **PostgreSQL 19.0 (PGlite 0.6.4 WASM)**.
> - **Hosted Supabase Free (`12/12` live integration checks passed `2026-12-22`):** Migrations `0001`–`0004` executed in the user's Supabase project; live local `next start` verified `POST /api/reports` (`201`, `$400.00`, `is_public: false`, `HttpOnly` cookie), direct DB rows (`reports` + `workloads`), public sharing (`/r/[publicId]` + `45,776` B PNG OG), private `404` & post-revocation `no-store`, `PATCH`/`DELETE` cookie auth (`401` without / `200` with), zero private/token/ID exposure, `503` offline fallback, and verified test-row cleanup (`0` rows left).
> - **Live Production Deployment (`https://token-pilot-blue.vercel.app/`):** Deployed on Vercel with Supabase Free persistence, public/private `/r/[publicId]` sharing, OG PNG generation, report downloads, and Brevo transactional email delivery verified; Meterline promotional CTAs and lead capture remain intentionally disabled (`false`).

1. Create a free Supabase project at [supabase.com](https://supabase.com/) (no credit card).
2. In **SQL Editor**, apply migrations in **exact order**:
   1. [0001_initial_schema.sql](file:///Users/shatakshidubey/Documents/TokenPilot/supabase/migrations/0001_initial_schema.sql) — creates `pgcrypto` extension (standard on hosted Supabase), `pricing_snapshots`, `reports`, `workloads`, `public_reports` (`security_invoker = true`), RLS, and revocations.
   2. [0002_leads_disabled.sql](file:///Users/shatakshidubey/Documents/TokenPilot/supabase/migrations/0002_leads_disabled.sql) — **optional on Hobby**; creates default-deny `leads` table (do **not** write to it on Vercel Hobby).
   3. [0003_phase8_report_hardening.sql](file:///Users/shatakshidubey/Documents/TokenPilot/supabase/migrations/0003_phase8_report_hardening.sql) — flips legacy `is_public = true` rows to `false`, sets default `false`, adds Phase 6 `workloads` columns, adds `content_hash` + `trg_pricing_snapshots_immutable`. **One-time migration warning:** two `ADD CONSTRAINT` statements are unguarded and fail with `[42710]` if re-run.
   4. [0004_atomic_create_report_rpc.sql](file:///Users/shatakshidubey/Documents/TokenPilot/supabase/migrations/0004_atomic_create_report_rpc.sql) — creates `SECURITY INVOKER` RPC `public.create_report_with_workloads(p_report jsonb, p_workloads jsonb)` (safe to re-run via `create or replace function`).
3. Confirm database expectations:
   - `EXECUTE` on `create_report_with_workloads` revoked from `PUBLIC`, `anon`, `authenticated`; granted **only** to `service_role`.
   - `anon` and `authenticated` receive `permission denied [42501]` on all tables, `public_reports`, and the RPC.
   - `service_role` bypasses RLS (`BYPASSRLS`) — server-side authorization in [reports-repo.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/db/reports-repo.ts) is the primary boundary.
4. Copy `Project URL` → `NEXT_PUBLIC_SUPABASE_URL` and `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` into Vercel Project Settings → Environment Variables (Server-only / Encrypted).

---

## 5. Vercel Hobby Deployment (Non-Commercial Prototype)

1. Import `https://github.com/shatakshi-3/TokenPilot` into Vercel Hobby (free `*.vercel.app` subdomain — do **not** attach a paid domain or enable paid add-ons/usage).
2. Framework preset: **Next.js** (Build Command: `npm run build`, Install Command: `npm ci`).
3. Set environment variables from Section 3 — **especially** `NEXT_PUBLIC_SITE_URL=https://<your-assigned-project>.vercel.app`.
4. Deploy. Verify:
   - `GET https://<app>.vercel.app/api/health` returns `200` with `meterlinePromoCta: false`, `leadCapture: false`, `transactionalEmail: false`, `aiIntake: false`.
   - `curl -I https://<app>.vercel.app/` shows `content-security-policy`, `strict-transport-security`, `x-content-type-options: nosniff`, `x-frame-options: DENY`.
   - `GET /r/bad!` returns HTTP `404` and `x-robots-tag: noindex, nofollow`.
   - `/analyze` → add workload → `/results` → Recharts render + Markdown/JSON/Copy/Print work cleanly without DB.
   - If Supabase is configured, run the **Hosted Supabase Smoke Checklist** (Section 6).

---

## 6. Verification Commands & Hosted Supabase Checklist

**Local pre-deploy gate (verified):**
```bash
npm run lint
npm run typecheck
npm test
rm -rf .next && npm run build
npm run test:e2e
npm audit
```

**Hosted Supabase local integration verification (`12/12` passed on `2026-12-22`):**
Verified locally via `next start` against the hosted Supabase Free project (test data deleted cleanly; `0` rows remaining; no commits/pushes made):
1. `.env.local` safe inspection + `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` configured (`Hobby` flags `false`).
2. `npm test` (`87/87`), `typecheck` (`0` errors), `lint` (`0` errors/warnings), `next build` (`12/12` static + dynamic routes).
3. `POST /api/reports` → `201`, `isPublic: false`, `$400.00` baseline, scoped `HttpOnly; SameSite=Lax; Secure` cookie.
4. Direct `supabase-js` query confirmed `public.reports` (`2026-12-21-v4`) and `public.workloads` (`Support Triage`) rows existed.
5. Private `404` enforcement: unauth API `404`, wrong cookie `404`, `/r/[publicId]` `404`, owner API `200`.
6. Public sharing (`PATCH { isPublic: true }` → `200`): unauth API `200`, `/r/[publicId]` `200`, OG `200` PNG (`45,776` B).
7. Revocation (`PATCH { isPublic: false }` → `200`): `/r/[publicId]` immediately `404`, OG `no-store`.
8. `DELETE` (`401` without cookie, `200` + `Max-Age=0` with cookie) + `0` rows left in Supabase.
9. Secret/PII/internal-ID protection verified across API & public HTML; database-unavailable `503` + safe `/r` fallback verified on isolated `next start`.

*(Still verify on Vercel Hobby after deploying: `/api/health`, live `https://<app>.vercel.app` headers, and a quick live save/delete smoke check; direct `anon` REST curl and direct `pricing_snapshots` `UPDATE` trigger were verified on local PostgreSQL 19.0 PGlite, not repeated via raw SQL on hosted Supabase.)*

---

## 7. Security, Privacy & Caching Notes

- **CSP & HSTS ([next.config.ts](file:///Users/shatakshidubey/Documents/TokenPilot/next.config.ts)):** Enforced CSP (`default-src 'self'`, no `'unsafe-eval'` in prod; dev-only for HMR); HSTS enabled only in production (`max-age=31536000; includeSubDomains`).
- **Cookies & Tokens:** `tp_mgr_<publicId>`, 256-bit CSPRNG, SHA-256 hex stored in Postgres, `timingSafeEqual` verification, `HttpOnly; SameSite=Lax; Path=/api/reports/<publicId>; Secure`. Clearing cookies permanently forfeits owner edit/delete access.
- **Rate Limiting:** In-memory sliding window (`POST` `20/10m`, `PATCH`/`DELETE` `60/10m`, `GET` `120/10m`, `intake` `10/10m`) with strict FIFO/LRU `maxEntries=1000` cap. Prefers `x-vercel-forwarded-for` → `x-real-ip` → `x-forwarded-for`. **Best-effort per warm serverless instance only** (not globally distributed).
- **OG Image Caching:** Public OG PNGs use `Cache-Control: public, max-age=300, s-maxage=300`; private/error fallbacks use `no-store`. Social platforms (X/Slack/Discord) may retain cached previews briefly after revoking a public report.

---

## 8. Rollback, Recovery & Troubleshooting

- **Rollback app deployment:** In Vercel Dashboard → Deployments → select last known good deployment → **Promote to Production** (or `git revert <commit>` + push to `main`).
- **Rollback DB:** Migrations `0001`–`0004` are additive. Do **not** drop tables on live data without a manual SQL export (`pg_dump` via Supabase connection string — Free tier has no automated daily backups).
- **`403 csrf_rejected` on Save/Update/Delete:** Check `NEXT_PUBLIC_SITE_URL` matches the exact browser origin (scheme + host + port, no trailing slash differences).
- **`503 database_unavailable` / Slow Saves:** Supabase Free auto-pauses after **7 days of inactivity**. Unpause in Supabase Dashboard. `supabase-server.ts` enforces a `6,000 ms` `AbortSignal.timeout` so paused DB wake-ups fail fast instead of hanging.
- **`409 pricing_snapshot_conflict`:** Published prices in `src/lib/pricing/catalog.ts` changed without bumping `PRICING_REGISTRY_VERSION`. Bump the version string before deploying changed prices.
- **`[42710] already exists` running `0003`:** Expected if `0003` was already applied once; skip re-running `0003`.

---

## 9. Activating Commercial Features (Non-Hobby Hosting Only)

Do **not** perform these steps on Vercel Hobby:
1. Migrate to commercially eligible hosting (e.g., Vercel Pro / Fly.io / AWS) + verified domain.
2. Upgrade Supabase to Pro (automated backups, no 7-day pause, PITR) and apply `0002_leads_disabled.sql`.
3. Add distributed Redis rate limiting and verify Brevo SPF/DKIM/DMARC records on your commercial sending domain.
4. Publish finalized legal Terms, Privacy Policy, and company contact details.
5. Flip `NEXT_PUBLIC_APP_MODE=production`, `ENABLE_METERLINE_CTA=true`, `ENABLE_LEAD_CAPTURE=true`, `ENABLE_TRANSACTIONAL_EMAIL=true`.
