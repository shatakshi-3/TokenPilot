# TokenPilot — Unit Economics (`UNIT_ECONOMICS.md`)

> **Transparency Notice:** All commercial figures below are **illustrative planning assumptions**, not actual Meterline customer results, verified margins, or active revenue. The MVP prototype runs strictly at **₹0 / \$0** direct spend.

## 1. Cost Per Analysis (TokenPilot Tool)

### Current Zero-Budget Prototype (Vercel Hobby + Optional Local Dev)
- **External paid LLM API cost per analysis:** **\$0.00** (deterministic TypeScript engine; optional Ollama runs locally on developer hardware only).
- **Hosting / Database / CI:** **\$0.00** within free-tier quotas (Vercel Hobby non-commercial, Supabase Free 500 MB DB, GitHub Actions free allowance).
- **Incremental storage per saved report:** ~5 KB row data + ~3 KB indexes ≈ **~8 KB/report** (`500 MB` holds roughly **~60,000** reports before requiring upgrades).

### Illustrative Commercial Hosting Baseline (Assuming 10,000 Reports / Month)
- Compute (Vercel Pro or small container host): ~\$20–\$40/mo
- Managed Postgres (Supabase Pro, automated backups, no pause): ~\$25/mo
- Transactional email (Resend Starter, verified domain): ~\$0–\$20/mo
- Distributed rate limiting (managed Redis): ~\$0–\$10/mo
- **Estimated fixed infra total:** ~**\$45–\$95/month** (**< \$0.01 per completed analysis** at 10k/month).

## 2. Lead-Generation Funnel Economics (Illustrative Assumptions)

Assuming commercial hosting is active and organic traffic arrives from HN, newsletters, and shared `/r/[publicId]` links:

- **Completed analyses:** 1,000 / month
- **High-savings share (`> \$1,000/mo` identified savings):** ~25% → **250 qualified analyses**
- **Lead-capture opt-in rate (post-results, no hard gate):** ~8% of high-savings users → **20 leads/month**
- **Effective tool Cost Per Lead (CPL):** At ~\$70/mo infra → **~\$3.50/lead** (organic distribution; excludes founder engineering time and any paid ads).
- **SQL / qualified-call rate:** ~25% → **5 calls/month** (**~\$14/qualified call** infra-only).
- **Closed-won rate (illustrative):** ~20% → **1 customer/month** (**~\$70 infra CAC**).

## 3. Illustrative Customer Value vs. Tool Cost

Consider a single converted startup spending **\$10,000/month** on LLM APIs after optimization:
- If Meterline's hypothetical committed-capacity agreement earns an illustrative **3–5% net take-rate/margin** (placeholder assumption — actual commercial economics unverified), monthly gross profit is **\$300–\$500/customer/month**.
- Over a hypothetical 12-month retention window, illustrative gross profit is **\$3,600–\$6,000** — comfortably covering **\$45–\$95/month** of TokenPilot hosting even at just **1–2 conversions per year**.

## 4. Key Risks to Unit Economics
- **Low-intent traffic skew:** Hobbyist workloads (`< \$50/mo`) consume hosting without converting; mitigated by zero paid LLM spend on the core engine and lazy-loading heavy chart JS.
- **Price-staleness churn:** Outdated registry pricing erodes trust immediately, killing word-of-mouth shares.
- **Paid acquisition inflation:** Paid search keywords ("LLM cost optimization") can push CPL far above organic baselines; validate organic channels and 3+ real customer interviews first.
