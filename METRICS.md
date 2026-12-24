# TokenPilot — Product Metrics (`METRICS.md`)

> **Privacy Notice:** The Vercel Hobby prototype embeds **zero third-party analytics scripts, cookies, or tracking pixels** and collects **no leads or personal information**. Metrics below define the measurement plan for future commercially eligible hosting.

## North Star Metric (Not DAU)

**Qualified High-Savings Analyses Completed per Month** — defined as distinct analyses where:
1. All workload lines use verified registry pricing (or explicitly flagged user overrides), AND
2. Identified deterministic savings exceed **\$1,000/month** (prior to any illustrative committed-capacity discount), AND
3. The user reaches a results view (without errors).

*Why not DAU?* A cost optimizer is a **periodic, high-intent workflow** (engineers audit spend monthly, quarterly, or before a launch — not daily). Daily Active Users would reward superficial tweaking over genuine economic insight.

## Supporting Input Metrics (Top 3)

| Stage | Metric | Target Range (Illustrative) |
| :--- | :--- | :--- |
| **1. Input completion** | `%` of `/analyze` visitors who add ≥1 valid workload line and reach `/results` | ≥ 45% |
| **2. Verification quality** | `%` of completed analyses with `hasUnverifiedModels = false` and `maxInputTokensPerRequest` supplied | ≥ 60% |
| **3. Sharing / export rate** | `%` of `/results` sessions triggering Export (MD/JSON/Print/Copy) or public `/r/[publicId]` share | ≥ 15% |

## What to Instrument First & Pivot Triggers

- **Instrument first (post-Hobby commercial migration):** Server-side event counters (no PII) on `POST /api/reports` creation, `/results` completion with `savingsTier` (`low` / `standard` / `high`), and `Export` / `Share` clicks.
- **What results would make the team change direction:**
  1. `< 20%` `/analyze → /results` completion (indicates form friction is too high — add quick-start templates or CSV import).
  2. `< 5%` export/share rate across 200+ analyses (indicates teams do not trust the numbers enough to share internally — prioritize live invoice/log parsing).
  3. `< 2%` high-savings lead opt-in after 300+ qualified analyses (indicates TokenPilot works as a standalone calculator but not as a Meterline funnel).

## Guardrail Metrics (Do Not Game the North Star)

- **Calculation integrity:** Conservation invariant violations (`baseline − savings ≠ optimized`) = **0**.
- **Pricing freshness:** Age of `PRICING_LAST_VERIFIED_DATE` ≤ **30 days** before triggering manual audit.
- **Unqualified-warning rate:** Track `%` of lines flagged `recommendationQualified: false` so users are guided to supply per-request max tokens rather than receiving misleading savings claims.
- **Reliability & latency:** `/results` mobile Lighthouse Performance **≥ 85** (currently **100**), `/api/reports` `503` error rate `< 1%` on healthy DB.
