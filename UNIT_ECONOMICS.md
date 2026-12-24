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

## 3. Illustrative Contract Size, LTV, Margin & Path to $1M ARR (18 Months)

All commercial figures below are **illustrative assumptions** (Meterline is fictional for this assignment):
- **Assumed contract size & gross margin:** Average committed-capacity contract on **\$15,000/month** AI spend at an illustrative **10% net take-rate/fee = \$1,500/month ACV (\$18,000 ARR)** and **80% gross margin** (**\$1,200/month** gross profit).
- **LTV (24-month assumed retention):** `\$1,200 × 24 = \$28,800` LTV.
- **CAC by channel (illustrative):** Organic Show HN/newsletters/share-loops (`\$70` infra-only; ~`\$500`–`\$1,200` blended with founder sales time) vs. outbound/partner referrals (`\$1,500`–`\$2,500` CAC), keeping LTV:CAC > 10:1.
- **Conversion funnel:** `1,000` analyses/mo → `25%` (`250`) high-savings → `8%` (`20`) leads → `25%` (`5`) qualified calls (`report-to-call = 2%` of high-savings, `25%` of leads) → `20%` (`1`) closed customer/mo (`call-to-close = 20%`).
- **Conditions for \$1M ARR within 18 months:** At **\$18,000 ARR/customer**, \$1M ARR requires **56 active customers** (~**3.1 net new customers/month**). That requires scaling from `1,000` to **~3,100 monthly analyses** (or raising high-savings lead opt-in from `8%` to `12%` and call-to-close from `20%` to `30%`) with <2% monthly logo churn.

## 4. Key Risks to Unit Economics
- **Low-intent traffic skew:** Hobbyist workloads (`< \$50/mo`) consume hosting without converting; mitigated by zero paid LLM spend on the core engine and lazy-loading heavy chart JS.
- **Price-staleness churn:** Outdated registry pricing erodes trust immediately, killing word-of-mouth shares.
- **Paid acquisition inflation:** Paid search keywords ("LLM cost optimization") can push CPL far above organic baselines; validate organic channels and 3+ real customer interviews first.
