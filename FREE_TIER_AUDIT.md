# TokenPilot — Free-Tier Audit

**Audit Date:** 2026-12-19  
**Budget Policy:** Strictly ₹0. No credit cards, no trials requiring payment details, no automatic paid upgrades, no pay-as-you-go billing, no custom domain purchase.

> **Disclaimer:** Free-tier policies and limits change over time. No service below is claimed to be "free forever." Re-verify each official URL before deploying or enabling any feature flag.

---

## 1. Summary Matrix

| Service | Tier | Active on Hobby Prototype? | Credit Card Required? | Commercial Use Permitted? | Auto-Upgrade / Overage Risk | Date Checked |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Vercel** | Hobby | **Yes** (prototype only) | No | **No** (personal/non-commercial only) | No — hard caps pause feature/project | 2026-12-19 |
| **Supabase** | Free | **Yes** (optional; graceful fallback) | No | Yes (within AUP & limits) | No — no card on file; pauses/restricts | 2026-12-19 |
| **GitHub** | Free (Personal) | **Yes** | No | Yes | No if no payment method added | 2026-12-19 |
| **GitHub Actions** | Included on GitHub Free | **Yes** (`ci.yml`) | No | Yes (within allowance) | No if no payment method added | 2026-12-19 |
| **Ollama** | Local Open-Source (MIT) | Optional local dev only | No | App: Yes (MIT); Models: varies by license | None — local hardware | 2026-12-19 |
| **Resend** | Free | **NO (Feature-flagged OFF)** | No | Yes (within limits; custom domain needed for external recipients) | No — returns HTTP 429 on quota hit | 2026-12-19 |

> **Cloud AI APIs:** None required or provisioned. Zero paid LLM keys used.  
> **Custom Domain / Paid DNS:** None purchased. Prototype uses free `*.vercel.app` subdomain.

---

## 2. Detailed Service Audits

### 2.1 Vercel — Hobby Plan
- **Purpose:** Hosting the Next.js personal, non-commercial prototype (`*.vercel.app`).
- **Free-tier allowance (per monthly cycle):**
  - Price: `$0/month`
  - Fast Data Transfer: 100 GB | Fast Origin Transfer: 10 GB
  - Edge/CDN Requests: 1,000,000 | Function Invocations: 1,000,000
  - Active CPU: 4 CPU-hours | Provisioned Memory: 360 GB-hours
  - Image Optimizations: 5,000 | Projects: up to 200 | Deployments/day: 100
- **Important limitations:**
  - Strictly **personal, non-commercial use**. Lead collection, sales conversion, or operating a business site on Hobby violates Vercel Terms of Service. Therefore `ENABLE_LEAD_CAPTURE` and `ENABLE_TRANSACTIONAL_EMAIL` **must remain `false`** on Hobby.
  - 1 concurrent build; cannot run local Ollama.
- **Credit card required?** No.
- **Commercial use permitted?** **No.** Must migrate to a commercially eligible host or Vercel Pro (`$20/developer/month` at check date) before activating live lead capture or Meterline sales conversion.
- **Quota exceeded behavior:** Affected feature or project pauses until the 30-day cycle resets.
- **Automatic paid upgrade?** No.
- **Date checked:** 2026-12-19
- **Official URLs:** https://vercel.com/docs/plans/hobby | https://vercel.com/docs/limits/fair-use-guidelines | https://vercel.com/pricing

---

### 2.2 Supabase — Free Plan
- **Purpose:** Optional PostgreSQL persistence for shareable public reports (`reports`, `workloads`, `pricing_snapshots`) and the **feature-flagged/disabled-on-Hobby** `leads` table schema.
- **Free-tier allowance:**
  - Price: `$0/month`
  - Active Projects: 2 per organization
  - Database Storage: 500 MB (shared CPU, 500 MB RAM)
  - File Storage: 1 GB | Egress: 5 GB | MAUs: 50,000 (unused in MVP)
- **Important limitations:**
  - **Auto-pauses after 7 consecutive days of inactivity** (manually unpauseable from dashboard).
  - **No automated daily backups** or Point-in-Time Recovery (PITR).
  - App must degrade gracefully to local/demo mode if unconfigured, paused, or unreachable.
- **Credit card required?** No.
- **Commercial use permitted?** Yes (within Supabase Acceptable Use Policy & quotas).
- **Quota exceeded behavior:** Database becomes restricted (read-only) or paused until cleaned up or manually upgraded.
- **Automatic paid upgrade?** No.
- **Date checked:** 2026-12-19
- **Official URLs:** https://supabase.com/pricing | https://supabase.com/docs/guides/platform/manage-your-usage/disk-size

---

### 2.3 GitHub Free & GitHub Actions
- **Purpose:** Public repository hosting + `.github/workflows/ci.yml` (lint, type-check, unit tests on push to `main`).
- **Free-tier allowance:**
  - Price: `$0/month`
  - Public repos: unlimited standard GitHub-hosted runner Actions compute.
  - Private/internal repos: `$12 USD/month` included compute allowance (~2,000 2-core Linux minutes at `~$0.006/min`).
  - Artifact & Packages storage: 500 MB shared pool | Cache storage: 10 GB/repo.
- **Important limitations:** Use `ubuntu-latest` to preserve private-repo allowance; keep artifacts minimal.
- **Credit card required?** No.
- **Commercial use permitted?** Yes.
- **Quota exceeded behavior:** Metered usage stops when no payment method is attached. If a card is ever added, set a spending budget with *"Stop usage when budget limit is reached"*.
- **Automatic paid upgrade?** No (without a payment method).
- **Date checked:** 2026-12-19
- **Official URLs:** https://github.com/pricing | https://docs.github.com/en/billing/concepts/product-billing/github-actions

---

### 2.4 Ollama (Optional — Local Dev Only)
- **Purpose:** Optional local plain-English workload extraction during development. Zero cost, no cloud API, no private data sent externally.
- **Free-tier allowance:** Local open-source software (MIT License). Limited only by local machine RAM/VRAM/CPU.
- **Important limitations:**
  - Not currently installed locally (`ollama: not found` on 2026-12-19).
  - Cannot run on Vercel Hobby serverless functions.
  - **Model licenses vary** (Apache 2.0, MIT, custom Meta Llama community license, etc.) — check each model's license separately.
- **Credit card required?** No.
- **Commercial use permitted?** App: Yes (MIT). Models: depends on individual model license.
- **Quota exceeded behavior:** N/A (local hardware).
- **Automatic paid upgrade?** No.
- **Date checked:** 2026-12-19
- **Official URLs:** https://ollama.com/ | https://github.com/ollama/ollama/blob/main/LICENSE

---

### 2.5 Resend — Free Tier (Implemented Adapter, DISABLED on Hobby Prototype)
- **Purpose:** Transactional email adapter (`lib/email/resend.ts`) for sending saved report links and price-drop alerts — **kept behind `ENABLE_TRANSACTIONAL_EMAIL=false` on the Vercel Hobby deployment.**
- **Free-tier allowance:**
  - Price: `$0/month`
  - **3,000 emails/month** (counts sent and received; CC/BCC count as separate emails)
  - **100 emails/day** (resets midnight UTC)
- **Important limitations:**
  - **Custom domain caveat (zero-budget impact):** Sending to arbitrary external user addresses requires verifying a sending domain. Without purchasing a custom domain, Resend restricts test sending to your own verified email address via `onboarding@resend.dev`. This is why transactional email remains disabled on the ₹0 prototype and is documented for activation once commercially hosted with a domain.
  - Free-tier limits apply per account; abuse protection is mandatory.
- **Credit card required?** No.
- **Commercial use permitted?** Yes (within Resend terms & quotas).
- **Quota exceeded behavior:** Returns HTTP `429` (`daily_quota_exceeded`) and halts sending until the UTC daily reset.
- **Automatic paid upgrade?** No.
- **Date checked:** 2026-12-19
- **Official URL:** https://resend.com/pricing (verified via Resend docs/knowledge base on 2026-12-19)

---

## 3. Open-Source Libraries & Tooling (Zero External Quota)

All local/bundled packages: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui (Radix), Lucide Icons, React Hook Form, Zod, Recharts, Vitest, React Testing Library, Playwright. Any added library (e.g., `decimal.js`, `@supabase/supabase-js`) will be checked for permissive open-source license and zero cost before installation.
