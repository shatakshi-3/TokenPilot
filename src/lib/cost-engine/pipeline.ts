import {
  ONE,
  TWELVE,
  ZERO,
  maxZero,
  roundMoney,
  roundPercent,
  toDecimal,
  type CalcDecimalValue,
} from "@/lib/cost-engine/decimal";
import { computeBaselineCost, computeMonthlyTokens } from "@/lib/cost-engine/baseline";
import {
  applyLongContextPricing,
  DEFAULT_CACHE_WRITE_FRACTION,
  evaluateBatchSavings,
  evaluateCommittedCapacity,
  evaluatePromptCaching,
  getEffectiveRoutingEasySplit,
  getEligibleCandidates,
} from "@/lib/cost-engine/levers";
import type {
  ActiveModelStrategy,
  CompatibilityNote,
  EngineOptions,
  LineOptimizationResult,
  ModelAlternative,
  WorkloadInput,
} from "@/lib/cost-engine/types";
import type { ModelPricingEntry } from "@/lib/pricing/types";
import { findModelEntry, hasUsablePricing } from "@/lib/pricing/lookup";
import { getDeepSeekPricingWindow } from "@/lib/pricing/deepseek-schedule";

const COMMITTED_DISCLAIMER =
  "Illustrative committed-capacity scenario — eligibility and actual discount must be confirmed.";

function buildEffectiveBaselineModel(
  workload: WorkloadInput,
  registryEntry: ModelPricingEntry | null,
): {
  entry: (ModelPricingEntry & { inputPricePer1M: string; outputPricePer1M: string }) | null;
  source: "registry" | "user_provided" | "unavailable";
} {
  const hasUserOverride =
    workload.customInputPricePer1M !== undefined &&
    workload.customOutputPricePer1M !== undefined;

  if (hasUserOverride) {
    if (
      !/^\d+(\.\d+)?$/.test(workload.customInputPricePer1M!) ||
      !/^\d+(\.\d+)?$/.test(workload.customOutputPricePer1M!)
    ) {
      return { entry: null, source: "unavailable" };
    }
    const customEntry: ModelPricingEntry & {
      inputPricePer1M: string;
      outputPricePer1M: string;
    } = {
      id: registryEntry?.id ?? `${workload.provider}/${workload.model}`,
      apiModelId: registryEntry?.apiModelId ?? workload.model,
      provider: workload.provider,
      providerLabel: registryEntry?.providerLabel ?? workload.provider,
      modelName: registryEntry?.modelName ?? workload.model,
      tier: registryEntry?.tier ?? "mid",
      currency: "USD",
      inputPricePer1M: workload.customInputPricePer1M!,
      outputPricePer1M: workload.customOutputPricePer1M!,
      contextWindowTokens: registryEntry?.contextWindowTokens ?? null,
      latencyCategory: registryEntry?.latencyCategory ?? "unknown",
      promptCaching: null,
      batchPricing: null,
      supportedTasks: [workload.taskCategory],
      taskQualityTier: registryEntry?.taskQualityTier ?? {},
      dataStatus: "illustrative",
      pricingSourceUrl: null,
      verifiedAt: null,
      notes: "User-supplied custom USD pricing (unverified).",
    };
    return { entry: customEntry, source: "user_provided" };
  }

  if (hasUsablePricing(registryEntry)) {
    return { entry: registryEntry, source: "registry" };
  }

  return { entry: null, source: "unavailable" };
}

function buildCompatibilitySavings(
  activeModel: ModelPricingEntry,
  monthlyInputTokens: CalcDecimalValue,
  monthlyOutputTokens: CalcDecimalValue,
  avgInputTokensPerRequest: number,
  repeatedPrefixPercentage: number,
  batchEligiblePercentage: number,
  latencySensitive: boolean,
  cacheWriteFraction: number,
): {
  cacheSavings: CalcDecimalValue;
  batchSavings: CalcDecimalValue;
  compatibility: CompatibilityNote;
  caveat: string | null;
} {
  const cacheEval = evaluatePromptCaching(
    activeModel,
    { monthlyInputTokens, monthlyOutputTokens },
    avgInputTokensPerRequest,
    repeatedPrefixPercentage,
    cacheWriteFraction,
  );

  const stackableFlag = activeModel.batchPricing?.stackableWithPromptCaching;

  // Evaluate standalone batch on this model (for comparison when stacking is disallowed)
  const batchFullEval = evaluateBatchSavings(
    activeModel,
    monthlyInputTokens,
    monthlyOutputTokens,
    batchEligiblePercentage,
    latencySensitive,
  );

  if (!cacheEval.applicable && !batchFullEval.applicable) {
    return {
      cacheSavings: ZERO,
      batchSavings: ZERO,
      compatibility: "not_applicable",
      caveat: null,
    };
  }

  if (cacheEval.applicable && !batchFullEval.applicable) {
    return {
      cacheSavings: cacheEval.savings,
      batchSavings: ZERO,
      compatibility: "not_applicable",
      caveat: null,
    };
  }

  if (!cacheEval.applicable && batchFullEval.applicable) {
    return {
      cacheSavings: ZERO,
      batchSavings: batchFullEval.savings,
      compatibility: "not_applicable",
      caveat: null,
    };
  }

  // Both caching and batch are individually applicable — MUST check compatibility gate!
  if (stackableFlag === true) {
    const residualBatchEval = evaluateBatchSavings(
      activeModel,
      cacheEval.uncachedInputTokens,
      monthlyOutputTokens,
      batchEligiblePercentage,
      latencySensitive,
    );
    return {
      cacheSavings: cacheEval.savings,
      batchSavings: residualBatchEval.savings,
      compatibility: "stacked_verified",
      caveat:
        "Batch discount applied only to uncached input and output tokens (cached tokens not double-discounted).",
    };
  }

  // Unsupported (false) or unverified ('unverified') → NEVER claim stacked savings!
  const pickCache = cacheEval.savings.greaterThanOrEqualTo(batchFullEval.savings);
  const compatibility: CompatibilityNote =
    stackableFlag === false ? "not_stacked_unsupported" : "not_stacked_unverified";
  const reasonLabel =
    stackableFlag === false
      ? "provider documentation forbids stacking prompt caching with batch discounts"
      : "prompt caching + batch stacking is unverified for this model";

  return {
    cacheSavings: pickCache ? cacheEval.savings : ZERO,
    batchSavings: pickCache ? ZERO : batchFullEval.savings,
    compatibility,
    caveat: `Caching and batch are not stacked (${reasonLabel}). Kept the higher single lever (${pickCache ? "prompt caching" : "batch processing"}) and set the other to $0.00.`,
  };
}

function normalizeMistralRegionalConfig(
  value: unknown,
): boolean | "unconfirmed" {
  if (value === true) return true;
  if (value === false) return false;
  return "unconfirmed";
}

function collectConditionalWarnings(
  models: ReadonlyArray<ModelPricingEntry>,
  avgInputTokensPerRequest: number,
  maxInputTokensPerRequest: number | undefined,
  longContextRequestSharePct: number | undefined,
  cacheAppliedToAnyLeg: boolean,
  allowOffPeakDeepSeek: boolean,
  executionPatternNote: string | null,
  mistralRegionalEndpoint: boolean | "unconfirmed",
): string[] {
  const warnings = new Set<string>();

  for (const model of models) {
    const cond = model.conditionalPricing;
    if (!cond) continue;

    const threshold = cond.longContextThresholdTokens;
    if (threshold !== undefined && cond.longContextNote) {
      if (maxInputTokensPerRequest === undefined && avgInputTokensPerRequest <= threshold) {
        warnings.add(
          `${model.modelName}: Per-request maximum input tokens not provided — average below ${threshold.toLocaleString("en-US")} tokens does not prove every request qualifies for short-context pricing.`,
        );
      } else if (
        avgInputTokensPerRequest > threshold ||
        (maxInputTokensPerRequest !== undefined && maxInputTokensPerRequest > threshold)
      ) {
        const shareMsg =
          longContextRequestSharePct !== undefined
            ? `Applied long-context multiplier to ${longContextRequestSharePct}% of requests.`
            : "No request-level long-context share provided; applied conservative upper-bound long-context multipliers.";
        warnings.add(`${model.modelName}: ${cond.longContextNote} ${shareMsg}`);
      }
    }

    if (cacheAppliedToAnyLeg && cond.cacheStorageFeeHourlyNote) {
      warnings.add(`${model.modelName}: ${cond.cacheStorageFeeHourlyNote}`);
    }

    if (cond.regionalPremiumNote && mistralRegionalEndpoint !== false) {
      warnings.add(
        mistralRegionalEndpoint === true
          ? `${model.modelName}: Regional endpoint (+10%) confirmed applicable — base rate understated by 10%.`
          : `${model.modelName}: ${cond.regionalPremiumNote}`,
      );
    }

    if (cond.requiresOffPeakSchedule && !allowOffPeakDeepSeek) {
      warnings.add(
        executionPatternNote ??
          `${model.modelName}: Off-peak pricing requires explicit off-peak schedule confirmation or a single-timestamp execution outside Mon–Fri 01:00–04:00 & 06:00–10:00 UTC.`,
      );
    }
  }

  return Array.from(warnings);
}

function buildOneSentenceReason(
  strategy: ActiveModelStrategy,
  targetName: string,
  smallName: string | null,
  easyShare: number,
  cacheSavings: CalcDecimalValue,
  batchSavings: CalcDecimalValue,
  totalSavings: CalcDecimalValue,
): string {
  if (totalSavings.isZero()) {
    return "No eligible cost reduction was identified under your quality, latency, and verified pricing constraints.";
  }
  const parts: string[] = [];
  if (strategy === "downgrade") {
    parts.push(`switching to ${targetName}`);
  } else if (strategy === "routing" && smallName) {
    parts.push(
      `routing ${Math.round(easyShare * 100)}% of simpler requests to ${smallName}`,
    );
  }
  if (cacheSavings.greaterThan(0)) parts.push("enabling prompt caching");
  if (batchSavings.greaterThan(0)) parts.push("moving eligible volume to batch");

  return `Estimated savings come from ${parts.join(", ")} without double-counting overlapping tokens.`;
}

export function calculateWorkloadLine(
  workload: WorkloadInput,
  registry: ReadonlyArray<ModelPricingEntry>,
  options: EngineOptions = {},
): LineOptimizationResult {
  const cacheWriteFraction =
    options.cacheWriteFraction ?? DEFAULT_CACHE_WRITE_FRACTION;
  if (
    !Number.isFinite(cacheWriteFraction) ||
    cacheWriteFraction < 0 ||
    cacheWriteFraction > 1
  ) {
    throw new RangeError(
      `Invalid cacheWriteFraction: ${cacheWriteFraction}. Must be finite and within [0, 1].`,
    );
  }
  const committedDiscountPct = options.committedDiscountPct ?? 20;
  if (
    !Number.isFinite(committedDiscountPct) ||
    committedDiscountPct < 0 ||
    committedDiscountPct > 90
  ) {
    throw new RangeError(
      `Invalid committedDiscountPct: ${committedDiscountPct}. Must be finite and within [0, 90].`,
    );
  }

  // DeepSeek off-peak requires EXPLICIT opt-in OR a single-timestamp execution resolving to off-peak.
  // Recurring, mixed, or unknown workloads NEVER silently receive off-peak pricing from one timestamp.
  let allowOffPeakDeepSeek = false;
  let executionPatternNote: string | null = null;
  if (options.deepseekScheduleMode === "off-peak") {
    allowOffPeakDeepSeek = true;
  } else if (options.executionTimestampUtc !== undefined) {
    if (options.workloadExecutionPattern === "single-timestamp") {
      allowOffPeakDeepSeek =
        getDeepSeekPricingWindow(options.executionTimestampUtc) === "off-peak";
    } else {
      executionPatternNote =
        "A single UTC timestamp cannot represent a recurring, mixed, or unknown workload schedule; conservative peak pricing is enforced.";
    }
  }

  // Missing or invalid/deserialized regional config strictly stays "unconfirmed"
  const mistralRegionalEndpoint = normalizeMistralRegionalConfig(
    options.mistralRegionalEndpoint,
  );

  const volumes = computeMonthlyTokens(
    workload.monthlyRequests,
    workload.avgInputTokensPerRequest,
    workload.avgOutputTokensPerRequest,
  );

  const registryEntry = findModelEntry(registry, workload.provider, workload.model);
  const resolved = buildEffectiveBaselineModel(workload, registryEntry);

  if (!resolved.entry) {
    return {
      workloadId: workload.id,
      workloadName: workload.workloadName,
      provider: workload.provider,
      model: workload.model,
      status: "pricing_unavailable",
      pricingSource: "unavailable",
      recommendationQualified: false,
      conditionalWarnings: [
        "Verified USD pricing is unavailable for this model; cannot produce an unqualified recommendation.",
      ],
      currency: "USD",
      monthlyInputTokens: volumes.monthlyInputTokens.toFixed(0),
      monthlyOutputTokens: volumes.monthlyOutputTokens.toFixed(0),
      baselineInputCostUsd: "0.0000",
      baselineOutputCostUsd: "0.0000",
      baselineMonthlyCostUsd: "0.0000",
      optimizedMonthlyCostUsd: "0.0000",
      monthlySavingsUsd: "0.0000",
      annualSavingsUsd: "0.0000",
      savingsPercentage: "0.00",
      standaloneLevers: {
        downgradeSavingsUsd: "0.0000",
        cachingSavingsUsd: "0.0000",
        batchSavingsUsd: "0.0000",
        routingSavingsUsd: "0.0000",
      },
      pipeline: {
        chosenStrategy: "keep",
        targetModelId: null,
        targetModelName: workload.model,
        routingSmallModelId: null,
        routingSmallModelName: null,
        routingEasyShare: 0,
        modelStepSavingsUsd: "0.0000",
        cacheStepSavingsUsd: "0.0000",
        batchStepSavingsUsd: "0.0000",
        cacheBatchCompatibility: "not_applicable",
        caveats: [
          "Verified USD pricing is unavailable for this model. Supply custom input/output prices per 1M tokens — unknown models are never assumed to cost $0.",
        ],
      },
      committedCapacity: {
        discountPct: toDecimal(committedDiscountPct).toFixed(2),
        monthlyCostUsd: "0.0000",
        additionalSavingsUsd: "0.0000",
        disclaimer: COMMITTED_DISCLAIMER,
      },
      oneSentenceReason:
        "Exact pricing is unavailable for this model; provide custom USD per-1M token rates to calculate savings.",
      topModelOptions: [],
    };
  }

  // Validate optional longContextRequestSharePct
  if (
    workload.longContextRequestSharePct !== undefined &&
    (!Number.isFinite(workload.longContextRequestSharePct) ||
      workload.longContextRequestSharePct < 0 ||
      workload.longContextRequestSharePct > 100)
  ) {
    throw new RangeError(
      `Invalid longContextRequestSharePct: ${workload.longContextRequestSharePct}. Must be finite and within [0, 100].`,
    );
  }

  // Apply per-request long-context multipliers when registry baseline exceeds threshold
  // (never silently apply short-context prices to requests exceeding threshold!)
  const longContextResult =
    resolved.source === "registry"
      ? applyLongContextPricing(
          resolved.entry,
          workload.avgInputTokensPerRequest,
          workload.maxInputTokensPerRequest,
          workload.longContextRequestSharePct,
        )
      : {
          effective: resolved.entry,
          longContextApplied: false,
          distributionUnknown: false,
        };

  const baseModel = longContextResult.effective;
  const baseline = computeBaselineCost(
    volumes,
    baseModel.inputPricePer1M,
    baseModel.outputPricePer1M,
  );
  const baseCost = baseline.totalCost;

  // Eligible alternative models for downgrade & top-3 table
  // Respects DeepSeek off-peak gate and per-request max input thresholds!
  const candidates = getEligibleCandidates(
    registry,
    workload.taskCategory,
    workload.qualityRequirement,
    volumes,
    {
      allowOffPeakDeepSeek,
      avgInputTokensPerRequest: workload.avgInputTokensPerRequest,
      maxInputTokensPerRequest: workload.maxInputTokensPerRequest,
    },
  );

  const cheapestCandidate = candidates[0] ?? null;
  const downgradeSavingsStandalone =
    cheapestCandidate && cheapestCandidate.monthlyCost.lessThan(baseCost)
      ? baseCost.minus(cheapestCandidate.monthlyCost)
      : ZERO;

  // Standalone caching on M0
  const standaloneCaching = evaluatePromptCaching(
    baseModel,
    volumes,
    workload.avgInputTokensPerRequest,
    workload.repeatedPrefixPercentage,
    cacheWriteFraction,
  );

  // Standalone batch on M0
  const standaloneBatch = evaluateBatchSavings(
    baseModel,
    volumes.monthlyInputTokens,
    volumes.monthlyOutputTokens,
    workload.batchEligiblePercentage,
    workload.latencySensitive,
  );

  // Routing candidate: cheapest eligible small model (tier === 'small') strictly cheaper than M0
  const easySplit = getEffectiveRoutingEasySplit(
    workload.taskCategory,
    workload.qualityRequirement,
    options.routingSplitOverrides,
  );
  const smallCandidate =
    candidates.find(
      (c) => c.entry.tier === "small" && c.monthlyCost.lessThan(baseCost),
    ) ?? null;

  let routingSavingsStandalone = ZERO;
  if (smallCandidate && easySplit > 0) {
    const r = toDecimal(easySplit);
    const routedCost = r
      .times(smallCandidate.monthlyCost)
      .plus(ONE.minus(r).times(baseCost));
    routingSavingsStandalone = maxZero(baseCost.minus(routedCost));
  }

  // --- SEQUENTIAL NON-DOUBLE-COUNTING PIPELINE ---
  // Step 1: Pick the single best mutually exclusive model strategy (keep vs downgrade vs routing)
  let chosenStrategy: ActiveModelStrategy = "keep";
  let modelStepSavings = ZERO;
  let activeModel: ModelPricingEntry & { inputPricePer1M: string; outputPricePer1M: string } =
    baseModel;
  let routingSmall: (ModelPricingEntry & { inputPricePer1M: string; outputPricePer1M: string }) | null =
    null;
  let usedEasyShare = 0;

  if (
    downgradeSavingsStandalone.greaterThan(0) &&
    downgradeSavingsStandalone.greaterThanOrEqualTo(routingSavingsStandalone) &&
    cheapestCandidate
  ) {
    chosenStrategy = "downgrade";
    modelStepSavings = downgradeSavingsStandalone;
    activeModel = cheapestCandidate.entry;
  } else if (routingSavingsStandalone.greaterThan(0) && smallCandidate) {
    chosenStrategy = "routing";
    modelStepSavings = routingSavingsStandalone;
    routingSmall = smallCandidate.entry;
    usedEasyShare = easySplit;
  }

  // Step 2 & 3: Caching + compatibility-gated batch on Step 1's active model(s)
  const caveats: string[] = [];
  if (resolved.source === "user_provided") {
    caveats.push("Using user-supplied USD prices (unverified registry data).");
  }
  if (chosenStrategy === "downgrade") {
    caveats.push(
      `Model substitution to ${activeModel.modelName} is not guaranteed to match baseline quality — validate on your own prompt eval set.`,
    );
  }
  if (chosenStrategy === "routing" && routingSmall) {
    caveats.push(
      `Routing assumes ${Math.round(usedEasyShare * 100)}% of requests are handled by ${routingSmall.modelName} and ${Math.round((1 - usedEasyShare) * 100)}% stay on ${baseModel.modelName}; validate classification accuracy before production rollout.`,
    );
  }

  let cacheStepSavings = ZERO;
  let batchStepSavings = ZERO;
  let compatibility: CompatibilityNote = "not_applicable";

  if (chosenStrategy === "routing" && routingSmall) {
    const r = toDecimal(usedEasyShare);
    const keepShare = ONE.minus(r);

    const smallLeg = buildCompatibilitySavings(
      routingSmall,
      volumes.monthlyInputTokens.times(r),
      volumes.monthlyOutputTokens.times(r),
      workload.avgInputTokensPerRequest,
      workload.repeatedPrefixPercentage,
      workload.batchEligiblePercentage,
      workload.latencySensitive,
      cacheWriteFraction,
    );
    const baseLeg = buildCompatibilitySavings(
      baseModel,
      volumes.monthlyInputTokens.times(keepShare),
      volumes.monthlyOutputTokens.times(keepShare),
      workload.avgInputTokensPerRequest,
      workload.repeatedPrefixPercentage,
      workload.batchEligiblePercentage,
      workload.latencySensitive,
      cacheWriteFraction,
    );

    cacheStepSavings = smallLeg.cacheSavings.plus(baseLeg.cacheSavings);
    batchStepSavings = smallLeg.batchSavings.plus(baseLeg.batchSavings);
    compatibility =
      smallLeg.compatibility === "not_stacked_unsupported" ||
      baseLeg.compatibility === "not_stacked_unsupported"
        ? "not_stacked_unsupported"
        : smallLeg.compatibility === "not_stacked_unverified" ||
            baseLeg.compatibility === "not_stacked_unverified"
          ? "not_stacked_unverified"
          : smallLeg.compatibility === "stacked_verified" ||
              baseLeg.compatibility === "stacked_verified"
            ? "stacked_verified"
            : "not_applicable";

    if (smallLeg.caveat) caveats.push(`${routingSmall.modelName}: ${smallLeg.caveat}`);
    if (baseLeg.caveat) caveats.push(`${baseModel.modelName}: ${baseLeg.caveat}`);
  } else {
    const singleLeg = buildCompatibilitySavings(
      activeModel,
      volumes.monthlyInputTokens,
      volumes.monthlyOutputTokens,
      workload.avgInputTokensPerRequest,
      workload.repeatedPrefixPercentage,
      workload.batchEligiblePercentage,
      workload.latencySensitive,
      cacheWriteFraction,
    );
    cacheStepSavings = singleLeg.cacheSavings;
    batchStepSavings = singleLeg.batchSavings;
    compatibility = singleLeg.compatibility;
    if (singleLeg.caveat) caveats.push(singleLeg.caveat);
  }

  // Conservation invariant: optimized === base - (modelStep + cacheStep + batchStep)
  const totalStepSavings = modelStepSavings
    .plus(cacheStepSavings)
    .plus(batchStepSavings);
  const clampedSavings = totalStepSavings.greaterThan(baseCost)
    ? baseCost
    : maxZero(totalStepSavings);
  const optimizedCost = maxZero(baseCost.minus(clampedSavings));
  const annualSavings = clampedSavings.times(TWELVE);
  const savingsPct = baseCost.isZero()
    ? ZERO
    : clampedSavings.dividedBy(baseCost).times(100);

  // Step 4: Separate illustrative committed-capacity scenario
  const committed = evaluateCommittedCapacity(optimizedCost, committedDiscountPct);

  // Top 3 eligible model options
  const topModelOptions: ModelAlternative[] = candidates.slice(0, 3).map((c) => {
    const delta = baseCost.minus(c.monthlyCost);
    const tier = c.entry.taskQualityTier[workload.taskCategory] ?? "balanced";
    const tradeOff =
      c.entry.id === baseModel.id
        ? "Current baseline model."
        : tier === "budget"
          ? "Lowest cost tier; validate accuracy on complex edge cases."
          : tier === "balanced"
            ? "Lower cost with balanced capability; run eval comparison before migrating."
            : "Frontier quality tier; compare latency and feature parity.";

    return {
      modelId: c.entry.id,
      provider: c.entry.provider,
      providerLabel: c.entry.providerLabel,
      modelName: c.entry.modelName,
      qualityTier: tier,
      monthlyCostUsd: roundMoney(c.monthlyCost),
      monthlySavingsVsCurrentUsd: roundMoney(maxZero(delta)),
      tradeOff,
      pricingSourceUrl: c.entry.pricingSourceUrl,
      dataStatus: c.entry.dataStatus,
    };
  });

  // Conditional pricing warnings (long context, Gemini storage, Mistral +10%, DeepSeek off-peak)
  const modelsInUse: ModelPricingEntry[] = [baseModel];
  if (chosenStrategy === "downgrade" && activeModel.id !== baseModel.id) {
    modelsInUse.push(activeModel);
  } else if (chosenStrategy === "routing" && routingSmall) {
    modelsInUse.push(routingSmall);
  }
  const conditionalWarnings = collectConditionalWarnings(
    modelsInUse,
    workload.avgInputTokensPerRequest,
    workload.maxInputTokensPerRequest,
    workload.longContextRequestSharePct,
    cacheStepSavings.greaterThan(0),
    allowOffPeakDeepSeek,
    executionPatternNote,
    mistralRegionalEndpoint,
  );
  for (const warning of conditionalWarnings) {
    caveats.push(warning);
  }
  const recommendationQualified =
    resolved.source === "registry" && conditionalWarnings.length === 0;

  return {
    workloadId: workload.id,
    workloadName: workload.workloadName,
    provider: workload.provider,
    model: workload.model,
    status: "calculated",
    pricingSource: resolved.source,
    recommendationQualified,
    conditionalWarnings,
    currency: "USD",
    monthlyInputTokens: volumes.monthlyInputTokens.toFixed(0),
    monthlyOutputTokens: volumes.monthlyOutputTokens.toFixed(0),
    baselineInputCostUsd: roundMoney(baseline.inputCost),
    baselineOutputCostUsd: roundMoney(baseline.outputCost),
    baselineMonthlyCostUsd: roundMoney(baseCost),
    optimizedMonthlyCostUsd: roundMoney(optimizedCost),
    monthlySavingsUsd: roundMoney(clampedSavings),
    annualSavingsUsd: roundMoney(annualSavings),
    savingsPercentage: roundPercent(savingsPct),
    standaloneLevers: {
      downgradeSavingsUsd: roundMoney(downgradeSavingsStandalone),
      cachingSavingsUsd: roundMoney(standaloneCaching.savings),
      batchSavingsUsd: roundMoney(standaloneBatch.savings),
      routingSavingsUsd: roundMoney(routingSavingsStandalone),
    },
    pipeline: {
      chosenStrategy,
      targetModelId: activeModel.id,
      targetModelName: activeModel.modelName,
      routingSmallModelId: routingSmall?.id ?? null,
      routingSmallModelName: routingSmall?.modelName ?? null,
      routingEasyShare: usedEasyShare,
      modelStepSavingsUsd: roundMoney(modelStepSavings),
      cacheStepSavingsUsd: roundMoney(cacheStepSavings),
      batchStepSavingsUsd: roundMoney(batchStepSavings),
      cacheBatchCompatibility: compatibility,
      caveats,
    },
    committedCapacity: {
      discountPct: committed.discountPct.toFixed(2),
      monthlyCostUsd: roundMoney(committed.committedMonthlyCost),
      additionalSavingsUsd: roundMoney(committed.additionalSavings),
      disclaimer: COMMITTED_DISCLAIMER,
    },
    oneSentenceReason: buildOneSentenceReason(
      chosenStrategy,
      activeModel.modelName,
      routingSmall?.modelName ?? null,
      usedEasyShare,
      cacheStepSavings,
      batchStepSavings,
      clampedSavings,
    ),
    topModelOptions,
  };
}
