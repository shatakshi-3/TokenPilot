# TokenPilot — Deployment & Activation Guide (Phase 0 Draft)

**Document Version:** 0.1.0 (Phase 0 Alignment Draft — Finalized in Phase 12)  
**Last Updated:** 2026-12-19

> **CRITICAL RESTRICTION — Vercel Hobby Plan:**  
> Vercel Hobby is strictly limited to **personal, non-commercial use**. TokenPilot deployed on Vercel Hobby is a **non-commercial prototype / assignment demonstration only**. Lead capture, `leads` table writes, transactional email, and live Meterline sales conversion **must remain disabled** on Vercel Hobby.

---

## 1. Environment Matrix

| Feature / Config | Vercel Hobby (Prototype — Current Target) | Commercially Eligible Host (Future Activation) |
| :--- | :--- | :--- |
| Hosting Tier | Vercel Hobby (`*.vercel.app`, ₹0) | Vercel Pro or other commercially eligible host |
| Custom Domain | None (free subdomain) | Required (e.g., for Resend external email delivery) |
| `ENABLE_ILLUSTRATIVE_COMMITTED_SCENARIO` | `true` (math scenario only) | `true` |
| `ENABLE_METERLINE_CTA` | **`false`** (no promo CTA / no sales banner) | `true` (live CTA) |
| `ENABLE_LEAD_CAPTURE` | **`false`** (no PII/sales leads collected) | `true` |
| `ENABLE_TRANSACTIONAL_EMAIL` | **`false`** (no email sent) | `true` |
| `ENABLE_AI_INTAKE` | **`false`** (manual input primary; Ollama local dev only) | Optional (local/env) |
| `NEXT_PUBLIC_APP_MODE` | `prototype` | `production` |
| Public Shareable Reports (`/r/[id]`) | **Enabled** (PII-stripped + dynamic OG image) | Enabled |
| Supabase `leads` table | Migration authored; **not active/written to** | Active with RLS + backups |

---

## 2. Prototype Deployment Environment Variables (Vercel Hobby)

Set in Vercel Project Settings → Environment Variables (never commit real secrets):

```bash
# Prototype mode & feature flags (keep commercial features OFF on Hobby)
NEXT_PUBLIC_APP_MODE=prototype
NEXT_PUBLIC_SITE_URL=https://<your-project>.vercel.app
ENABLE_ILLUSTRATIVE_COMMITTED_SCENARIO=true
ENABLE_METERLINE_CTA=false
ENABLE_LEAD_CAPTURE=false
ENABLE_TRANSACTIONAL_EMAIL=false
ENABLE_AI_INTAKE=false

# Configurable thresholds / illustrative assumptions
METERLINE_SAVINGS_THRESHOLD_USD=1000
LOW_SAVINGS_THRESHOLD_USD=50
METERLINE_DISCOUNT_PCT=20

# Optional Supabase Free (for shareable public report URLs)
NEXT_PUBLIC_SUPABASE_URL=<optional-supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<optional-supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<optional-server-only-key>
```

> If Supabase variables are omitted or the Free project is paused after 7 days of inactivity, TokenPilot still runs locally with analysis, dashboard, download, print, and copy working seamlessly.

---

## 3. Activating Commercial / Lead-Generation Features (Non-Hobby Hosting Only)

Do **not** enable these steps on Vercel Hobby. Complete this checklist only after migrating to a commercially eligible hosting plan:

1. **Migrate hosting:** Deploy the repository to a commercially eligible plan (e.g., Vercel Pro, Fly.io, Render, or self-hosted container) and attach a verified business domain.
2. **Provision Supabase commercial-ready setup:** Upgrade to a plan with automated backups and no 7-day inactivity pause (e.g., Supabase Pro); apply all migrations including the `leads` table and verify RLS policies deny unauthenticated public reads.
3. **Configure privacy & legal:** Publish real Privacy Policy, Terms of Service, consent copy, data retention policy, and verified company contact details (replacing prototype placeholders).
4. **Configure transactional email (Resend):**
   - Add and verify DNS records (`SPF`, `DKIM`, `DMARC`) for your sending domain in Resend.
   - Set server-only env vars: `RESEND_API_KEY`, `EMAIL_FROM=reports@yourdomain.com`.
   - Set `ENABLE_TRANSACTIONAL_EMAIL=true`.
5. **Enable lead capture:**
   - Configure distributed IP rate limiting (e.g., Redis) for `/api/leads` and `/api/intake`.
   - Set `ENABLE_LEAD_CAPTURE=true` and `NEXT_PUBLIC_APP_MODE=production`.
   - Verify end-to-end: submit test lead → verify row in `leads` → verify report link email arrives → verify public `/r/[publicId]` strips email & company name.
6. **Enable bounded AI intake (optional):**
   - External paid LLM API budget is strictly **`$0`** on this repository. On commercial hosting, keep `ENABLE_AI_INTAKE=false` unless the operator explicitly authorizes and budgets an LLM provider key with strict provider-level billing caps and server-side rate limiting.
   - Confirm fallback works when AI intake is disabled or times out.
7. **Run post-activation verification:** Lighthouse mobile check (Perf ≥ 85, A11y ≥ 90, Best Practices ≥ 90), security checklist, and verify no secrets leak into client bundles.
