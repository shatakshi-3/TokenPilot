# TokenPilot — Pricing Sources

**Registry Version:** `2026-12-21-v4` *(Phase 6 per-request long-context & execution-pattern hardened)*  
**Currency:** USD (`$`) exclusively per 1M tokens  
**Last Verified:** `2026-12-21`

> **Accuracy & Verification Note:** Every model rate below comes from official provider pricing/documentation pages checked on `2026-12-21`. Context-length surcharges, regional multipliers, speed modes, and retention TTL tiers are noted explicitly where published. Prompt caching + batch stacking is enabled **only** where official documentation explicitly confirms stacking; otherwise the engine marks stacking `false` or `'unverified'` and claims **$0 stacked savings**.

---

## OpenAI
- `gpt-6.2-astra` (flagship, short context ≤272K): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-21
  - Prompt caching: write **$10.00** (30-min TTL; 12-hr TTL write **$20.00**) / read $0.40 per 1M tokens (min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-21
  - Batch API: 50% off standard rates (up to 24h async); stacking with prompt caching marked `unverified` (conservative $0 stacked savings)
- `gpt-6.2-sol` (mid-tier, short context ≤272K): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-21
  - Prompt caching: write **$2.50** (30-min TTL; 12-hr TTL write **$5.00**) / read $0.10 per 1M tokens (min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-21
  - Batch API: 50% off standard rates; stacking with prompt caching marked `unverified`
- `gpt-6-luna` (small, short context ≤272K): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-21
  - Prompt caching: write **$0.125** (30-min TTL; 12-hr TTL write **$0.25**) / read $0.01 per 1M tokens (min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-21
  - Batch API: 50% off standard rates; stacking with prompt caching marked `unverified`
- *Pricing caveats:* Requests exceeding 272K input tokens apply Long-context rates (**2× input/cache, 1.5× output**). Fast mode doubles standard rates (2×).

## Anthropic
- `claude-opus-5-5` (flagship, **1M context**): input $4.00 / output $20.00 per 1M tokens — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-21
  - Prompt caching: write $5.00 (5-min TTL; $8.00 for 1-hr TTL) / read $0.20 per 1M tokens (min 512 tokens) — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-21
  - Batch API: 50% off all input, output, and caching token prices; **stacking with prompt caching verified `true`** *(engine conservatively applies batch only to uncached input + output)*
- `claude-sonnet-5-5` (mid-tier, **1M context**): input $2.00 / output $10.00 per 1M tokens — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-21
  - Prompt caching: write $2.50 (5-min TTL; $4.00 for 1-hr TTL) / read $0.10 per 1M tokens (min 512 tokens) — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-21
  - Batch API: 50% off; **stacking verified `true`** *(conservative uncached-only pipeline math)*
- `claude-haiku-5-5` (small, ≤100K context): input $0.10 / output $0.50 per 1M tokens — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-21
  - Prompt caching: write $0.125 (5-min TTL) / read $0.01 per 1M tokens (min 512 tokens) — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-21
  - Batch API: 50% off; **stacking verified `true`** *(conservative uncached-only pipeline math)*
- *Pricing caveats:* Haiku 5.5 >100K input context moves to $0.50 input / $2.50 output per 1M tokens. Thinking tokens are billed as output tokens.

## Google (Gemini)
- `Gemini 4 Carbon` (flagship): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Context caching: read $0.20 per 1M tokens (~95% off, min 4,096 tokens; hourly storage fees vary) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Batch API: 50% off standard input/output rates; stacking multiplier marked `unverified` (conservative $0 stacked savings)
- `Gemini 4 Hydrogen` (mid-tier): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Context caching: read $0.075 per 1M tokens (~95% off, min 4,096 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Batch API: 50% off; stacking marked `unverified`
- `Gemini 3.5 Flash-Lite` (small): input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Context caching: read $0.03 per 1M tokens (~90% off conservative 3.x rate, min 4,096 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-21
  - Batch API: 50% off; stacking marked `unverified`
- *Pricing caveats:* Thinking/reasoning tokens count as output tokens. Explicit Context Caching storage is approximately **$1.00 / 1M tokens / hour** (not modeled in per-request totals). Official Google notices indicate Gemini 4 cache writes shift from base input rate to **1.25× base input on 2027-01-12**.

## Mistral
- `mistral-large-4-0` (flagship): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-21
  - Prompt caching: read $0.07 per 1M tokens (90% off, 64-token minimum block) — https://mistral.ai/pricing/ — checked 2026-12-21
  - Batch API: 50% off standard rates (24h window); stacking marked `unverified`
- `mistral-small-4-0-26-03` (mid-tier): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-21
  - Prompt caching: not listed on official rate card (omitted, not assumed)
  - Batch API: 50% off standard rates
- `ministral-3b-2512` (small): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing/ — checked 2026-12-21
  - Prompt caching: not listed on official rate card (omitted, not assumed)
  - Batch API: 50% off standard rates
- *Pricing caveats:* Regional EU/global endpoints add **+10%** over standard global rates.

## DeepSeek
- `deepseek-v4-pro` (Peak — flagship): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Prompt caching: cache hit $0.044 per 1M tokens (implicit prefix caching; no separate write surcharge published) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Batch API: not documented (omitted)
- `deepseek-v4-pro` (Off-Peak — mid-tier rate window): input $0.66 / output $1.98 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Prompt caching: cache hit $0.022 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Batch API: not documented (omitted)
- `deepseek-flash` (Peak — small): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Prompt caching: cache hit $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
  - Batch API: not documented (omitted)
- *Pricing caveats:* Official DeepSeek API currently publishes 2 active models (`deepseek-v4-pro`, `deepseek-flash`), each billed at **Peak** (Mon–Fri 01:00–04:00 & 06:00–10:00 UTC) or **Off-Peak** (50% cheaper outside peak, including weekends & Chinese public holidays). `deepseek-flash` Off-Peak drops further to $0.15 input / $0.60 output ($0.003 cache hit).

## Groq (Hosted Open-Weight)
- `qwen/qwen3.8-27b` (flagship preview): input $0.80 / output $4.00 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
  - Prompt caching: omitted (not offered on preview model)
  - Batch API: 50% off standard rates; **stacking marked `false`**
- `openai/gpt-oss-120b` (mid-tier production MoE): input $0.15 / output $0.60 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
  - Prompt caching: read $0.075 per 1M tokens (~50% off standard input) — https://console.groq.com/docs/models — checked 2026-12-21
  - Batch API: 50% off standard rates; **stacking marked `false`** (Groq batch does not stack with prompt caching)
- `openai/gpt-oss-20b` (small production MoE): input $0.075 / output $0.30 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
  - Prompt caching: read $0.0375 per 1M tokens (~50% off standard input) — https://console.groq.com/docs/models — checked 2026-12-21
  - Batch API: 50% off standard rates; **stacking marked `false`**
- *Pricing caveats:* Classic Meta Llama endpoints on Groq moved to Enterprise / Contact Sales on self-serve plans, so TokenPilot uses Groq's currently published self-serve open-weight models (`gpt-oss-120b`, `gpt-oss-20b`, `qwen3.8-27b`). Independent aggregators list slightly higher tiered rates on some plans; verify inside your Groq Console before budgeting.

---

## Phase 6 Audit Findings & Fixes (`2026-12-21-v2`)
- **Discrepancies found & fixed in `src/lib/pricing/catalog.ts`:**
  1. Added exact `apiModelId` field to all 18 entries (`claude-opus-5-5`, `mistral-large-4-0`, `ministral-3b-2512`, `openai/gpt-oss-120b`, etc.).
  2. Added verified OpenAI 30-min cache-write rates (`$10.00`, `$2.50`, `$0.125` per 1M tokens) — previously `null`, which understated cache-write overhead.
  3. Corrected OpenAI long-context modifier note (`>272K`: `2×` input/cache, `1.5×` output — previously stated "~2×" generically).
  4. Corrected Anthropic Opus 5.5 & Sonnet 5.5 context window from `200,000` to `1,000,000` tokens.
  5. Added Gemini hourly cache-storage caveat (`~$1.00/1M tokens/hr`) and `2027-01-12` `1.25×` cache-write change notice.
  6. Added Mistral regional endpoint `+10%` caveat.
- **Confirmed non-stacking:** Groq official Batch docs confirm flat batch rate regardless of cache status (`stackableWithPromptCaching: false`). DeepSeek has no separate Batch API (uses automatic Peak/Off-Peak scheduling).
- **Phase 6 Conditional-Pricing & Schedule Enforcement (`2026-12-21-v3`):** Added structured `conditionalPricing` metadata to `src/lib/pricing/catalog.ts` and `getDeepSeekPricingWindow()` in `src/lib/pricing/deepseek-schedule.ts`. OpenAI `>272K`, Haiku `>100K`, Gemini active cache storage, Mistral regional `+10%`, and unconfirmed DeepSeek off-peak schedules now set `recommendationQualified: false` with explicit warnings — and short-context / off-peak-only entries are excluded from unqualified automatic recommendations.

## Pricing Update Process
1. Re-check each official URL above quarterly (or before any public release).
2. Update `src/lib/pricing/catalog.ts`, bump `PRICING_REGISTRY_VERSION`, and update every `verifiedAt` date (`YYYY-MM-DD`).
3. Update this file (`PRICING_SOURCES.md`) with exact URLs and check date.
4. Re-run `npm test` (including `src/tests/unit/pricing-registry.test.ts`), `npm run typecheck`, `npm run lint`, and `npm run build`.
