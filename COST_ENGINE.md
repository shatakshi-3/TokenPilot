# TokenPilot — Cost Calculation Engine Specification

**Document Version:** 1.0.0 (Phase 1 — Pending User Approval)  
**Module Path:** `src/lib/cost-engine/`  
**Currency:** `USD` (`$`) exclusively for MVP  
**AI Usage:** **ZERO.** Pure deterministic TypeScript module with zero I/O, zero network calls, and zero LLM involvement.

---

## 1. Arithmetic & Rounding Policy

JavaScript IEEE 754 floats drift on sub-cent prices (e.g., `0.075 / 1_000_000`). To guarantee reliable, reproducible financial estimates:

- Use **`decimal.js`** (MIT License, ₹0, zero external services) with precision `20` and rounding mode `Decimal.ROUND_HALF_UP`.
- **No premature rounding:** Keep full decimal precision through every intermediate token, cache, batch, routing, and scenario calculation.
- **Boundary rounding:**
  - Storage (`numeric(14,4)`): round to **4 decimal places** (`$0.0001`).
  - Percentages (`savings_percentage`): round to **2 decimal places** (`0.01%`).
  - Display (UI / OG Image / Markdown):
    - Totals ≥ `$100`: round to nearest whole dollar or `$X,XXX.XX` consistently (KPI cards: whole `$` for ≥`$1,000`, 2 decimals below `$1,000`).
    - Sub-dollar amounts (`$0.00` < x < `$1.00`): show 2–4 decimals so small token costs never visually collapse to `$0.00`.
    - Exact zero (`0`): display `$0.00`.
- **Annualized projection:** Computed strictly as `monthly_savings × 12` (linear extrapolation) and always labeled as an **estimated annual projection, not a guarantee**.

---

## 2. Pricing Registry Data Structure (`src/lib/pricing/types.ts`)

Separated completely from calculation logic. Must include **at least 6 providers × 3 tiers = ≥18 models**:
1. OpenAI (flagship, mid-tier, smallest)
2. Anthropic (flagship, mid-tier, smallest)
3. Google Gemini (flagship, mid-tier, smallest)
4. Mistral (flagship, mid-tier, smallest)
5. DeepSeek (flagship, mid-tier, smallest)
6. Hosted open-weight provider (e.g., Llama models on Groq or Together AI — flagship, mid-tier, smallest)

```ts
export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'mistral'
  | 'deepseek'
  | 'groq'      // or 'together' — finalized with verified official pricing in Phase 5
  | 'custom';   // unknown/unlisted model supplied by user

export type ModelTier = 'flagship' | 'mid' | 'small';

export type TaskCategory =
  | 'chat'
  | 'classification/extraction'
  | 'summarisation'
  | 'code generation'
  | 'RAG/Q&A'
  | 'agentic/multi-step';

export type QualityRequirement =
  | 'must stay frontier'
  | 'good enough is fine'
  | 'cheapest that works';

export type DataStatus = 'verified' | 'illustrative' | 'unavailable';

export interface PromptCachePricing {
  supported: boolean;
  /** USD per 1M tokens for writing/creating a cache entry (null if same as input or free/implicit) */
  writePricePer1M: string | null;
  /** USD per 1M tokens for reading cached input tokens */
  readPricePer1M: string;
  /** Minimum prompt tokens required by provider to qualify for caching (e.g. 1024) */
  minCacheableTokens: number;
  /** Optional provider assumption note (e.g. "5-min ephemeral TTL; 1 cache write assumed per 10 requests") */
  note: string;
  sourceUrl: string;
  verifiedAt: string; // YYYY-MM-DD
}

export interface BatchPricing {
  supported: boolean;
  /** Explicit batch input/output prices OR discount fraction (e.g. "0.50" = 50% off) */
  inputPricePer1M?: string;
  outputPricePer1M?: string;
  discountFraction?: string; // e.g., "0.50"
  /** Provider/model-specific flag: can prompt caching and batch discounts stack? */
  stackableWithPromptCaching: boolean | 'unverified';
  stackingSourceUrl?: string;
  turnaroundNote: string;    // e.g., "Up to 24-hour async batch window"
  sourceUrl: string;
  verifiedAt: string;
}

export interface ModelPricingEntry {
  id: string;                 // canonical slug e.g. "anthropic/claude-sonnet-..."
  provider: ProviderId;
  providerLabel: string;
  modelName: string;
  tier: ModelTier;
  currency: 'USD';
  /** Decimal strings to avoid float literals in source data */
  inputPricePer1M: string | null;   // null ONLY when dataStatus === 'unavailable'
  outputPricePer1M: string | null;
  contextWindowTokens: number | null;
  latencyCategory: 'fast' | 'medium' | 'slow' | 'unknown';
  promptCaching: PromptCachePricing | null;
  batchPricing: BatchPricing | null;
  supportedTasks: TaskCategory[];
  /** Per-task quality tier mapping (synced with MODEL_TIERS.md) */
  taskQualityTier: Record<TaskCategory, 'frontier' | 'balanced' | 'budget'>;
  dataStatus: DataStatus;
  pricingSourceUrl: string | null;
  verifiedAt: string | null;  // YYYY-MM-DD
  notes?: string;
}
```

### Missing / Unknown Pricing Rule
- **Never** assume an unknown/custom model costs `$0`.
- If a model has `dataStatus === 'unavailable'` (or `inputPricePer1M === null`):
  - Mark that workload line as `status: 'pricing_unavailable'`.
  - Prompt the user to either enter explicit custom input/output USD prices per 1M tokens (flagged clearly as `user_provided` / `illustrative`) **or** exclude it from exact dollar totals with a visible warning banner (`hasUnverifiedModels: true`).

---

## 3. Exact Mathematical Formulas (Per Workload Line $w$)

Given validated inputs for workload line $w$:
- $R$ = `monthlyRequests` ($\ge 0$)
- $T_{\text{in}}$ = `avgInputTokensPerRequest` ($\ge 0$)
- $T_{\text{out}}$ = `avgOutputTokensPerRequest` ($\ge 0$)
- $p_{\text{cache}}$ = `repeatedPrefixPercentage / 100` ($0 \le p_{\text{cache}} \le 1$)
- $p_{\text{batch}}$ = `batchEligiblePercentage / 100` ($0 \le p_{\text{batch}} \le 1$)
- $L_{\text{sens}}$ = `latencySensitive` (boolean; if `true`, effective $p_{\text{batch}} = 0$)

### 3.1 Token Volumes
$$
\text{InTok} = R \times T_{\text{in}} \qquad \text{OutTok} = R \times T_{\text{out}}
$$

### 3.2 Baseline Monthly Cost (Current Model $M_0$)
$$
C_{\text{in}}(M) = \frac{\text{InTok}}{1{,}000{,}000} \times P_{\text{in}}(M)
$$
$$
C_{\text{out}}(M) = \frac{\text{OutTok}}{1{,}000{,}000} \times P_{\text{out}}(M)
$$
$$
C_{\text{base}}(M_0) = C_{\text{in}}(M_0) + C_{\text{out}}(M_0)
$$

*(Helper function `lineCost(M, InTok, OutTok)` returns input, output, and total Decimal cost for any model $M$.)*

---

### 3.3 Lever 1 — Model Downgrade (Compatible Cheaper Model)
Eligibility rules (`src/lib/pricing/model-tiers.ts` ↔ `MODEL_TIERS.md`):
- `"must stay frontier"` → eligible models must have `taskQualityTier[task] === 'frontier'`.
- `"good enough is fine"` → eligible models must have `taskQualityTier[task] ∈ {'frontier', 'balanced'}`.
- `"cheapest that works"` → eligible models may be any tier (`'frontier'`, `'balanced'`, `'budget'`).

Exclude models with `dataStatus === 'unavailable'`. Select the **cheapest eligible model $M_d$** by baseline cost $C_{\text{base}}(M_d)$:
$$
S_{\text{downgrade}} = \max\!\big(0,\; C_{\text{base}}(M_0) - C_{\text{base}}(M_d)\big)
$$
- If $M_d$ is identical to $M_0$ (or not cheaper), $S_{\text{downgrade}} = 0$.
- Also return the **top 3 eligible alternatives** ordered by cost (with quality tier, price delta, and explicit trade-off note).

---

### 3.4 Lever 2 — Prompt Caching (On a Given Active Model $M$)
Applies **only** when:
- `M.promptCaching?.supported === true`, AND
- $p_{\text{cache}} > 0$, AND
- Repeated prefix per request satisfies the provider's minimum cache threshold:
  $$\text{PrefixTokPerReq} = T_{\text{in}} \times p_{\text{cache}} \ge M.\text{promptCaching.minCacheableTokens}$$

**Cache Write vs. Cache Read Accounting:**  
Real providers charge a **cache write** rate (when different from base input) and a discounted **cache read** rate. To avoid overstating savings, we model a configurable steady-state cache write fraction $w_f$ (default: **$w_f = 0.05$**, i.e., ~1 cache write per 20 requests — documented transparently as an adjustable assumption when providers bill write premiums!):
- If `writePricePer1M === null` (provider has no write surcharge / implicit caching), $P_{\text{write}} = P_{\text{in}}(M)$ and effective write premium is `$0`.
- Total repeated-prefix tokens: $\text{PrefixTok} = \text{InTok} \times p_{\text{cache}}$
- Written tokens: $\text{WriteTok} = \text{PrefixTok} \times w_f$
- Read tokens: $\text{ReadTok} = \text{PrefixTok} \times (1 - w_f)$
- Uncached tokens: $\text{UncachedTok} = \text{InTok} - \text{PrefixTok}$

$$
C_{\text{in,cached}}(M) = \frac{\text{UncachedTok} \times P_{\text{in}}(M) + \text{WriteTok} \times P_{\text{write}}(M) + \text{ReadTok} \times P_{\text{read}}(M)}{1{,}000{,}000}
$$
$$
S_{\text{cache}}(M) = \max\!\big(0,\; C_{\text{in}}(M) - C_{\text{in,cached}}(M)\big)
$$
*(Output token cost is unchanged by prompt caching. Note: if a provider's cache write premium causes $C_{\text{in,cached}} > C_{\text{in}}$, savings clamp to `0` and caching is marked "not cost-effective at this prefix/write ratio".)*

---

### 3.5 Lever 3 — Batch Processing (On a Given Active Model $M$)
Applies **only** when:
- `M.batchPricing?.supported === true`, AND
- `latencySensitive === false`, AND
- Effective eligible share $p_{\text{batch}} > 0$.

When `batchPricing` gives explicit batch prices:
- Batch input unit price $P_{\text{in,batch}}(M)$ and batch output unit price $P_{\text{out,batch}}(M)$.
Otherwise, from `discountFraction` $d_b$ (e.g., `0.50`):
- $P_{\text{in,batch}}(M) = P_{\text{in}}(M) \times (1 - d_b)$
- $P_{\text{out,batch}}(M) = P_{\text{out}}(M) \times (1 - d_b)$

**Provider/Model-Specific Compatibility Check (Mandatory — Never Assume Stacking):**  
Do **NOT** assume prompt caching and batch discounts stack for any provider or model. Before claiming combined caching + batch savings on model $M^*$, the engine checks `M*.batchPricing?.stackableWithPromptCaching`:
- **`true` (explicitly verified by official docs):** Compute batch discount **only** on uncached input tokens and output tokens in the eligible batch share (never double-discount cached read/write tokens):
  $$
  S_{\text{batch,pipeline}}(M^*) = p_{\text{batch}} \times \Big(
    \frac{\text{UncachedTok} \times (P_{\text{in}}(M^*) - P_{\text{in,batch}}(M^*))}{10^6}
    + \frac{\text{OutTok} \times (P_{\text{out}}(M^*) - P_{\text{out,batch}}(M^*))}{10^6}
  \Big)
  $$
- **`false` OR `'unverified'` (unsupported or unverified combination):** **Stacking is disallowed and produces `$0` claimed stacked savings.** Instead, the engine evaluates **Caching-only on $M^*$** vs. **Batch-only on $M^*$** as mutually exclusive alternatives, picks whichever yields the strictly lower monthly cost for that line, sets the other lever's pipeline contribution to **`$0.00`**, and attaches an explicit caveat note: *"Caching and batch discounts are not stacked for this model because stacking is unsupported or unverified."*

---

### 3.6 Lever 4 — Model Routing (Easy vs. Hard Split)
Evaluated as an **alternative to full downgrade** when a user keeps their current model $M_0$ for complex requests and routes easy requests to the cheapest eligible **small** model $M_s$ (where $C_{\text{base}}(M_s) < C_{\text{base}}(M_0)$).

Configurable default easy-request split $r_{\text{easy}}$ per task type (documented rationale shown in UI):

| Task Type | Default $r_{\text{easy}}$ | Rationale |
| :--- | :--- | :--- |
| `classification/extraction` | `0.80` (80% small / 20% current) | Majority of tagging/extraction items are clear-cut; ambiguous cases escalate. |
| `summarisation` | `0.60` (60% small / 40% current) | Routine summaries handle well on small models; long/nuanced docs stay on current. |
| `chat` | `0.70` (70% small / 30% current) | FAQs and short turns dominate support chat; escalations use stronger model. |
| `RAG/Q&A` | `0.60` (60% small / 40% current) | Grounded single-hop answers work cheaply; multi-hop synthesis stays on current. |
| `code generation` | `0.40` (40% small / 60% current) | Boilerplate/docstrings route cheaply; complex refactors require stronger models. |
| `agentic/multi-step` | `0.25` (25% small / 75% current) | Simple formatting steps route cheaply; planning/tool-use needs higher reliability. |

*(If `qualityRequirement === 'must stay frontier'`, default $r_{\text{easy}} = 0$ unless the user explicitly overrides routing in assumptions — because silently sending frontier-required traffic to a small model would violate their requirement!)*

$$
C_{\text{routed}} = r_{\text{easy}} \times C_{\text{base}}(M_s) + (1 - r_{\text{easy}}) \times C_{\text{base}}(M_0)
$$
$$
S_{\text{routing}} = \max\!\big(0,\; C_{\text{base}}(M_0) - C_{\text{routed}}\big)
$$

---

### 3.7 Lever 5 — Committed Capacity (Illustrative Meterline 20% Scenario)
Kept **strictly separate** from the core optimization savings so users can see:
1. Core achievable optimization savings (provider-native levers anyone can apply today).
2. Additional illustrative committed-capacity discount (`default: 20%`, configurable `METERLINE_DISCOUNT_PCT`):

$$
C_{\text{committed}} = C_{\text{optimized}} \times (1 - d_{\text{commit}}) \qquad \text{where } d_{\text{commit}} = 0.20
$$
$$
S_{\text{committed}} = C_{\text{optimized}} - C_{\text{committed}}
$$

Always labeled: *"Illustrative 20% off list price (Meterline committed-capacity assumption — eligibility and actual discount must be confirmed)."*  
**Never** included silently inside `optimized_monthly_cost` or core `monthly_savings`.

---

## 4. Sequential Non-Double-Counting Pipeline (`pipeline.ts`)

Levers interact — naive summation (`S_downgrade + S_cache + S_batch + S_routing`) double-counts overlapping dollars and **can exceed 100%**. TokenPilot prevents this strictly:

```mermaid
flowchart LR
    B["Step 0: Baseline<br/>C_base(M0)"] --> M["Step 1: Model Strategy<br/>Choose BEST of:<br/>• Keep M0<br/>• Full Downgrade (Md)<br/>• Routing (r*Ms + (1-r)*M0)<br/>(Mutually Exclusive!)"]
    M --> C["Step 2: Prompt Caching<br/>Apply M*'s REAL cache pricing<br/>to repeated prefix tokens"]
    C --> BA["Step 3: Batch Processing<br/>ONLY if stackableWithPromptCaching===true:<br/>discount uncached input + output.<br/>Otherwise pick cheaper of Cache vs Batch!"]
    BA --> OPT["Core Optimized Cost<br/>C_optimized"]
    OPT -.->|"Shown Separately<br/>(Illustrative Only)"| CM["Step 4: Committed Capacity<br/>20% flat off C_optimized"]
```

### Exact Sequential Rules & Invariants
1. **Model selection before caching/batch:** As the assignment PDF explicitly requires (*"Caching savings on a model you've just recommended replacing are not real savings"*), caching and batch rates are always computed on the **chosen post-Step-1 model(s) $M^*$**, never on the replaced baseline model $M_0$.
2. **Downgrade vs. Routing exclusivity:** On any single line, we never apply routing *on top of* an already-downgraded model. We compare **Option A (Keep $M_0$)**, **Option B (Full Downgrade to $M_d$)**, and **Option C (Routing $r \cdot M_s + (1-r) \cdot M_0$)**, pick the lowest-cost eligible option as Step 1's winner, and record its exact delta as `step1Savings`.
3. **Caching on $M^*$:** For a routed line, caching applies separately to each leg's real cache pricing weighted by $r_{\text{easy}}$ and $(1 - r_{\text{easy}})$.
4. **Batch compatibility gate:** If `stackableWithPromptCaching === true`, batch applies only to uncached input + output tokens within `batchEligiblePercentage` (when `latencySensitive === false`). If `false` or `'unverified'`, **no stacked savings are claimed** — the engine compares Cache-only vs. Batch-only on $M^*$ and keeps the single cheaper lever (setting the other to `$0`).
5. **Exact conservation invariant (enforced by unit tests!):**
   $$
   C_{\text{base}} - \big(S_{\text{model\_step}} + S_{\text{cache\_step}} + S_{\text{batch\_step}}\big) \equiv C_{\text{optimized}}
   $$
   And $0 \le C_{\text{optimized}} \le C_{\text{base}}$, so savings percentage is strictly bounded in $[0\%, 100\%]$.

### Worked Non-Double-Counting Example (Assuming Verified `stackableWithPromptCaching === true`)
Suppose a line spends **`$1,000/mo`** on baseline $M_0$ (say `$800` input + `$200` output):
- Standalone downgrade to $M_d$ (`50%` cheaper): saves `$500` (leaves `$500`).
- Standalone caching on $M_0$ (`80%` prefix, `90%` read discount): saves `$576` on `$800` input.
- Standalone batch on $M_0$ (`50%` batchable, `50%` off): saves `$250`.
- **Naive (WRONG) sum:** `$500 + $576 + $250 = $1,326` (**132.6% savings — impossible!**)
- **TokenPilot Sequential Pipeline (CORRECT):**
  1. Step 1 (Downgrade to $M_d$): `$1,000 → $500` (**saves `$500`**; input is now `$400`, output `$100`).
  2. Step 2 (Caching on $M_d$, assuming 80% prefix, 90% read discount, 0% write surcharge for simplicity): saves `0.80 × 0.90 × $400 = $288` (**residual `$212`**; uncached input `$80`, cached `$32`, output `$100`).
  3. Step 3 (Batch on $M_d$ uncached input + output only, 50% batchable, 50% off): saves `0.50 × 0.50 × ($80 + $100) = $45` (**residual `$167`**).
  - **Core optimized monthly cost:** **`$167.00`**
  - **Core monthly savings:** `$500 + $288 + $45 = $833.00` (**83.3%**, exact invariant `$1,000 - $833 = $167`!)
  - **Optional illustrative 20% Meterline committed capacity on top:** `$167 × 0.20 = $33.40` additional illustrative savings → **`$133.60/mo`**.

---

## 5. Independent Scenarios Returned by Engine

For transparency (and to power charts & comparisons), `calculateReport()` returns:
1. `baseline` — Current cost with zero changes.
2. `downgradeOnly` — Standalone downgrade savings on $M_0$.
3. `cachingOnly` — Standalone prompt caching savings on $M_0$.
4. `batchOnly` — Standalone batch savings on $M_0$.
5. `routingOnly` — Standalone routing savings on $M_0$.
6. `combinedOptimized` — **Headline recommended scenario** (sequential non-double-counting pipeline).
7. `combinedWithCommitted` — Separate illustrative Meterline 20% scenario on top of `combinedOptimized`.

Portfolio aggregations returned:
- `totalBaselineMonthly`, `totalOptimizedMonthly`, `totalMonthlySavings`, `totalAnnualSavings` (`× 12`), `savingsPercentage`.
- `leverContributions` (exact sequential savings sums summing to `totalMonthlySavings`).
- `spendByWorkload[]`, `spendByProvider[]`, `spendByModel[]`.
- `savingsTier`:
  - `'high'` if `totalMonthlySavings > 1000` (USD)
  - `'low'` if `totalMonthlySavings < 50` (USD)
  - `'standard'` otherwise
- `topRecommendations[]` (deterministic top 3 ranked by dollar impact, each containing: action, rationale, estimated monthly savings, difficulty `low | medium | high`, trade-offs, and validation checklist).

---

## 6. Testability & Unit Test Matrix (Phase 6 Gate)

Because `src/lib/cost-engine/` is pure TypeScript with injected registry data, Vitest tests run in milliseconds with zero network or DB:

| # | Test Case | Assertion |
| :--- | :--- | :--- |
| 1 | Exact token & baseline cost | Decimal math matches hand-calculated USD to 4 decimals (`0.075/1M` etc., zero float drift) |
| 2 | Model downgrade respects quality tier | `"must stay frontier"` never picks a `budget`/`balanced` model |
| 3 | Prompt caching with write premium & min tokens | Below `minCacheableTokens` → `$0`; write surcharge correctly reduces net savings; clamps to `0` if negative |
| 4 | Batch pricing respects latency sensitivity | `latencySensitive = true` → `$0` batch savings even if `batchEligiblePercentage = 100` |
| 5 | Routing math & default splits | Blended cost matches `r * small + (1-r) * current`; `"must stay frontier"` defaults `r = 0` |
| 6 | **Non-double-counting invariant** | `combinedSavings` strictly `<` naive sum on overlapping workload; exact equality `base - (s1+s2+s3) === optimized`; % strictly in `[0, 100]` |
| 7 | Committed capacity separation | 20% illustrative scenario applies on top of `combinedOptimized` without altering core savings |
| 8 | Zero requests / zero tokens / very large counts | `0` requests → `$0.00`, `0%` (no `NaN`/`Infinity`); `10^10` requests stays exact |
| 9 | Missing / unavailable pricing | Never silently priced at `$0`; flagged `pricing_unavailable` + `hasUnverifiedModels: true` |
| 10 | Threshold classification | `$1,000.01` → `high`; `$49.99` → `low`; `$50.00` → `standard` |
| 11 | Annualization & rounding | `annualSavings === monthlySavings * 12` before display formatting |
| 12 | Cache + batch compatibility gate | When `stackableWithPromptCaching` is `false` or `'unverified'`, claimed stacked savings = `$0` and engine picks the strictly cheaper single lever |

---

## 7. Phase 6 Verification & Hardening Updates (`2026-12-21`)
- **Explicit `EngineOptions` validation:** Invalid or non-finite `cacheWriteFraction` (outside `[0, 1]`), `committedDiscountPct` (outside `[0, 90]`), or `routingSplitOverrides` (outside `[0, 1]`) now throw descriptive `RangeError`s rather than silently clamping.
- **Malformed registry protection:** `hasUsablePricing()` validates non-negative finite decimal strings (`/^\d+(\.\d+)?$/`) so corrupt/negative registry records fail safely to `pricing_unavailable` (never `$0`).
- **User-supplied custom price overrides:** Explicit custom input/output USD rates now override registry defaults (flagged `pricingSource: 'user_provided'` and `hasUnverifiedModels: true`) to support negotiated enterprise pricing baselines.
- **Conservative Anthropic batch+cache stacking note:** Although official Anthropic docs discount both uncached and cached tokens by 50% on Batch, TokenPilot intentionally applies the batch discount **only** to uncached input + output tokens so combined savings are never overstated.
- **Exact `apiModelId` metadata:** Every `ModelPricingEntry` carries the verified provider API model identifier separately from internal slug `id`.
- **Real-registry test coverage:** `src/tests/unit/phase6-audit.test.ts` runs all 18 real models × 6 tasks verifying conservation invariants, 0..100% bounds, hand-calculated Anthropic/OpenAI/Groq/Gemini/Mistral/DeepSeek math, snapshot immutability, and malformed-entry safety.

### Conditional Pricing & DeepSeek UTC Schedule Guards (`2026-12-21-v4`)
- **Per-Request Long-Context Distribution (`maxInputTokensPerRequest`, `longContextRequestSharePct`):**
  - Long-context surcharges apply **per request**, never to averages alone.
  - If `maxInputTokensPerRequest` is omitted on a model with a long-context threshold (OpenAI `272,000`, Haiku 5.5 `100,000`), `recommendationQualified` is **`false`** even when average input tokens are below the threshold.
  - If `maxInputTokensPerRequest > threshold` (or `avg > threshold`), short-context tiers are **excluded** from automatic downgrade/routing candidates, **and** `applyLongContextPricing()` scales the baseline cost calculation using the published multipliers (OpenAI: `2×` input/cache, `1.5×` output; Haiku 5.5: `5×` input/output = `$0.50/$2.50`). When `longContextRequestSharePct` is provided, only that share gets the multiplier; when omitted, conservative upper-bound multipliers apply to 100% and `recommendationQualified` is `false`.
- **Google Gemini (when caching applies):** Explicit context-cache hourly storage (`~$1.00 / 1M tokens / hr`) and the `2027-01-12` `1.25×` write shift mark the line unqualified with an explicit warning.
- **Mistral (`mistralRegionalEndpoint`):** Strictly normalized — only boolean `false` confirms global endpoint. Missing (`undefined`), `null`, `"false"` string, `0`, or any invalid deserialized value remains **`"unconfirmed"`**, keeping `recommendationQualified: false` with the `+10%` surcharge warning.
- **DeepSeek Peak/Off-Peak UTC Guard (`src/lib/pricing/deepseek-schedule.ts`):**
  - Peak: **Mon–Fri `01:00–04:00 UTC` `[01:00, 04:00)` and `06:00–10:00 UTC` `[06:00, 10:00)`**.
  - Off-Peak: all other UTC times, including Saturdays & Sundays *(Chinese public holidays are not auto-guessed without a verified calendar)*.
  - Off-peak is allowed **only** when `deepseekScheduleMode === "off-peak"` OR (`executionTimestampUtc` is provided **AND** `workloadExecutionPattern === "single-timestamp"` **AND** the timestamp resolves to off-peak). Recurring, mixed, unknown, or unspecified workloads **never** silently receive off-peak pricing from a single timestamp.
- **Boundary & regression tests:** `src/tests/unit/phase6-conditional.test.ts` covers missing `maxInputTokensPerRequest`, `avg <= threshold < max` (conservative & exact-share blended), Haiku 5× step-up, Zod `max >= avg`, Gemini storage toggle, invalid deserialized Mistral config, second-level DeepSeek UTC transitions, and recurring/mixed/unknown timestamp blocking.
