import {
  ONE,
  ONE_HUNDRED,
  ONE_MILLION,
  ZERO,
  maxZero,
  toDecimal,
  type CalcDecimalValue,
} from "@/lib/cost-engine/decimal";
import { computeBaselineCost, computeTokenCost, type TokenVolumes } from "@/lib/cost-engine/baseline";
import type { ModelPricingEntry, TaskCategory } from "@/lib/pricing/types";
import { hasUsablePricing, isModelQualityEligible } from "@/lib/pricing/lookup";
import type { QualityRequirement } from "@/lib/pricing/types";

export const DEFAULT_CACHE_WRITE_FRACTION = 0.05;

export const DEFAULT_ROUTING_EASY_SPLIT: Readonly<Record<TaskCategory, number>> = {
  "classification/extraction": 0.8,
  summarisation: 0.6,
  chat: 0.7,
  "RAG/Q&A": 0.6,
  "code generation": 0.4,
  "agentic/multi-step": 0.25,
};

export interface EligibleCandidate {
  entry: ModelPricingEntry & { inputPricePer1M: string; outputPricePer1M: string };
  monthlyCost: CalcDecimalValue;
}

export interface CandidateFilterOptions {
  /** Only true when caller explicitly confirms off-peak UTC execution for DeepSeek */
  allowOffPeakDeepSeek?: boolean;
  /** Per-request max input tokens when explicitly provided */
  maxInputTokensPerRequest?: number;
  /** Average input tokens per request */
  avgInputTokensPerRequest?: number;
}

export function applyLongContextPricing(
  entry: ModelPricingEntry & { inputPricePer1M: string; outputPricePer1M: string },
  avgInputTokensPerRequest: number,
  maxInputTokensPerRequest?: number,
  longContextRequestSharePct?: number,
): {
  effective: ModelPricingEntry & { inputPricePer1M: string; outputPricePer1M: string };
  longContextApplied: boolean;
  distributionUnknown: boolean;
} {
  const cond = entry.conditionalPricing;
  const threshold = cond?.longContextThresholdTokens;
  if (threshold === undefined) {
    return { effective: entry, longContextApplied: false, distributionUnknown: false };
  }

  // Average below threshold does NOT prove every request is short-context
  if (maxInputTokensPerRequest === undefined && avgInputTokensPerRequest <= threshold) {
    return { effective: entry, longContextApplied: false, distributionUnknown: true };
  }

  const exceedsThreshold =
    avgInputTokensPerRequest > threshold ||
    (maxInputTokensPerRequest !== undefined && maxInputTokensPerRequest > threshold);

  if (!exceedsThreshold) {
    return { effective: entry, longContextApplied: false, distributionUnknown: false };
  }

  const inMult = toDecimal(cond?.longContextInputMultiplier ?? "1");
  const outMult = toDecimal(cond?.longContextOutputMultiplier ?? "1");

  // If no share is supplied, apply conservative upper-bound long-context multiplier to 100%
  const shareFraction =
    longContextRequestSharePct !== undefined &&
    Number.isFinite(longContextRequestSharePct)
      ? toDecimal(Math.min(100, Math.max(0, longContextRequestSharePct))).dividedBy(
          ONE_HUNDRED,
        )
      : ONE;

  const effectiveInFactor = ONE.minus(shareFraction).plus(shareFraction.times(inMult));
  const effectiveOutFactor = ONE.minus(shareFraction).plus(shareFraction.times(outMult));

  const scaledCaching = entry.promptCaching
    ? {
        ...entry.promptCaching,
        writePricePer1M:
          entry.promptCaching.writePricePer1M !== null
            ? toDecimal(entry.promptCaching.writePricePer1M)
                .times(effectiveInFactor)
                .toString()
            : null,
        readPricePer1M: toDecimal(entry.promptCaching.readPricePer1M)
          .times(effectiveInFactor)
          .toString(),
      }
    : null;

  return {
    effective: {
      ...entry,
      inputPricePer1M: toDecimal(entry.inputPricePer1M)
        .times(effectiveInFactor)
        .toString(),
      outputPricePer1M: toDecimal(entry.outputPricePer1M)
        .times(effectiveOutFactor)
        .toString(),
      promptCaching: scaledCaching,
    },
    longContextApplied: true,
    distributionUnknown: longContextRequestSharePct === undefined,
  };
}

export function getEligibleCandidates(
  registry: ReadonlyArray<ModelPricingEntry>,
  task: TaskCategory,
  requirement: QualityRequirement,
  volumes: TokenVolumes,
  filter: CandidateFilterOptions = {},
): EligibleCandidate[] {
  const allowOffPeak = filter.allowOffPeakDeepSeek === true;
  const avgInput = filter.avgInputTokensPerRequest ?? 0;
  const maxInput = filter.maxInputTokensPerRequest;
  const eligible: EligibleCandidate[] = [];

  for (const entry of registry) {
    if (!hasUsablePricing(entry)) continue;
    if (!isModelQualityEligible(entry, task, requirement)) continue;

    // Never silently recommend off-peak-only pricing
    if (entry.conditionalPricing?.requiresOffPeakSchedule && !allowOffPeak) {
      continue;
    }

    // Never recommend a short-context-priced tier when any request exceeds its threshold
    const longCtxThreshold = entry.conditionalPricing?.longContextThresholdTokens;
    if (longCtxThreshold !== undefined) {
      if (avgInput > longCtxThreshold) continue;
      if (maxInput !== undefined && maxInput > longCtxThreshold) continue;
    }

    const cost = computeBaselineCost(
      volumes,
      entry.inputPricePer1M,
      entry.outputPricePer1M,
    );
    eligible.push({ entry, monthlyCost: cost.totalCost });
  }

  return eligible.sort((a, b) => a.monthlyCost.comparedTo(b.monthlyCost));
}

export interface CacheEvaluation {
  applicable: boolean;
  uncachedInputTokens: CalcDecimalValue;
  cachedReadTokens: CalcDecimalValue;
  cachedWriteTokens: CalcDecimalValue;
  uncachedInputCost: CalcDecimalValue;
  totalInputCostAfterCache: CalcDecimalValue;
  savings: CalcDecimalValue;
  reason?: string;
}

/**
 * Evaluates prompt caching using the model's REAL cache write & read prices
 * and minimum cacheable token threshold. Never claims savings when unsupported
 * or when write premiums exceed read discounts.
 */
export function evaluatePromptCaching(
  model: ModelPricingEntry,
  volumes: TokenVolumes,
  avgInputTokensPerRequest: number,
  repeatedPrefixPercentage: number,
  cacheWriteFraction = DEFAULT_CACHE_WRITE_FRACTION,
): CacheEvaluation {
  const inputPrice = model.inputPricePer1M;
  if (!inputPrice) {
    return {
      applicable: false,
      uncachedInputTokens: volumes.monthlyInputTokens,
      cachedReadTokens: ZERO,
      cachedWriteTokens: ZERO,
      uncachedInputCost: ZERO,
      totalInputCostAfterCache: ZERO,
      savings: ZERO,
      reason: "Model input pricing unavailable for caching calculation.",
    };
  }

  const baseInputCost = computeTokenCost(volumes.monthlyInputTokens, inputPrice);
  const caching = model.promptCaching;

  if (!caching || !caching.supported) {
    return {
      applicable: false,
      uncachedInputTokens: volumes.monthlyInputTokens,
      cachedReadTokens: ZERO,
      cachedWriteTokens: ZERO,
      uncachedInputCost: baseInputCost,
      totalInputCostAfterCache: baseInputCost,
      savings: ZERO,
      reason: "Prompt caching is not supported or not verified for this model.",
    };
  }

  const prefixFraction = toDecimal(repeatedPrefixPercentage).dividedBy(ONE_HUNDRED);
  if (prefixFraction.isZero() || volumes.monthlyInputTokens.isZero()) {
    return {
      applicable: false,
      uncachedInputTokens: volumes.monthlyInputTokens,
      cachedReadTokens: ZERO,
      cachedWriteTokens: ZERO,
      uncachedInputCost: baseInputCost,
      totalInputCostAfterCache: baseInputCost,
      savings: ZERO,
    };
  }

  const prefixTokensPerReq = toDecimal(avgInputTokensPerRequest).times(prefixFraction);
  if (prefixTokensPerReq.lessThan(caching.minCacheableTokens)) {
    return {
      applicable: false,
      uncachedInputTokens: volumes.monthlyInputTokens,
      cachedReadTokens: ZERO,
      cachedWriteTokens: ZERO,
      uncachedInputCost: baseInputCost,
      totalInputCostAfterCache: baseInputCost,
      savings: ZERO,
      reason: `Repeated prefix (~${prefixTokensPerReq.toDecimalPlaces(0).toString()} tokens) is below minimum cacheable threshold (${caching.minCacheableTokens} tokens).`,
    };
  }

  const prefixTokens = volumes.monthlyInputTokens.times(prefixFraction);
  const writeFrac = toDecimal(Math.min(1, Math.max(0, cacheWriteFraction)));
  const writeTokens = prefixTokens.times(writeFrac);
  const readTokens = prefixTokens.times(ONE.minus(writeFrac));
  const uncachedTokens = volumes.monthlyInputTokens.minus(prefixTokens);

  const writePrice = caching.writePricePer1M ?? inputPrice;
  const uncachedInputCost = computeTokenCost(uncachedTokens, inputPrice);
  const writeCost = computeTokenCost(writeTokens, writePrice);
  const readCost = computeTokenCost(readTokens, caching.readPricePer1M);

  const totalAfter = uncachedInputCost.plus(writeCost).plus(readCost);
  const netSavings = maxZero(baseInputCost.minus(totalAfter));

  if (netSavings.isZero()) {
    return {
      applicable: false,
      uncachedInputTokens: volumes.monthlyInputTokens,
      cachedReadTokens: ZERO,
      cachedWriteTokens: ZERO,
      uncachedInputCost: baseInputCost,
      totalInputCostAfterCache: baseInputCost,
      savings: ZERO,
      reason: "Cache write overhead offsets read savings at the modeled write frequency.",
    };
  }

  return {
    applicable: true,
    uncachedInputTokens: uncachedTokens,
    cachedReadTokens: readTokens,
    cachedWriteTokens: writeTokens,
    uncachedInputCost,
    totalInputCostAfterCache: totalAfter,
    savings: netSavings,
  };
}

export interface BatchUnitRates {
  batchInputPricePer1M: CalcDecimalValue;
  batchOutputPricePer1M: CalcDecimalValue;
}

export function getBatchUnitRates(model: ModelPricingEntry): BatchUnitRates | null {
  if (
    !model.batchPricing ||
    !model.batchPricing.supported ||
    model.inputPricePer1M === null ||
    model.outputPricePer1M === null
  ) {
    return null;
  }

  const baseIn = toDecimal(model.inputPricePer1M);
  const baseOut = toDecimal(model.outputPricePer1M);

  if (
    model.batchPricing.inputPricePer1M !== undefined &&
    model.batchPricing.outputPricePer1M !== undefined
  ) {
    return {
      batchInputPricePer1M: toDecimal(model.batchPricing.inputPricePer1M),
      batchOutputPricePer1M: toDecimal(model.batchPricing.outputPricePer1M),
    };
  }

  if (model.batchPricing.discountFraction !== undefined) {
    const multiplier = ONE.minus(toDecimal(model.batchPricing.discountFraction));
    return {
      batchInputPricePer1M: baseIn.times(multiplier),
      batchOutputPricePer1M: baseOut.times(multiplier),
    };
  }

  return null;
}

/**
 * Evaluates batch savings on specified eligible input & output tokens.
 * Passing uncachedInputTokens when stacking is verified prevents double-counting.
 */
export function evaluateBatchSavings(
  model: ModelPricingEntry,
  inputTokensEligibleForBatch: CalcDecimalValue,
  outputTokensEligibleForBatch: CalcDecimalValue,
  batchEligiblePercentage: number,
  latencySensitive: boolean,
): { applicable: boolean; savings: CalcDecimalValue; reason?: string } {
  if (latencySensitive) {
    return {
      applicable: false,
      savings: ZERO,
      reason: "Batch processing skipped because workload is marked latency-sensitive.",
    };
  }

  const batchFrac = toDecimal(batchEligiblePercentage).dividedBy(ONE_HUNDRED);
  if (batchFrac.isZero()) {
    return { applicable: false, savings: ZERO };
  }

  const rates = getBatchUnitRates(model);
  if (!rates || model.inputPricePer1M === null || model.outputPricePer1M === null) {
    return {
      applicable: false,
      savings: ZERO,
      reason: "Batch pricing is not supported or not verified for this model.",
    };
  }

  const inDelta = maxZero(
    toDecimal(model.inputPricePer1M).minus(rates.batchInputPricePer1M),
  );
  const outDelta = maxZero(
    toDecimal(model.outputPricePer1M).minus(rates.batchOutputPricePer1M),
  );

  const fullBatchSavings = inputTokensEligibleForBatch
    .dividedBy(ONE_MILLION)
    .times(inDelta)
    .plus(outputTokensEligibleForBatch.dividedBy(ONE_MILLION).times(outDelta));

  const savings = maxZero(fullBatchSavings.times(batchFrac));
  return {
    applicable: savings.greaterThan(0),
    savings,
  };
}

export function getEffectiveRoutingEasySplit(
  task: TaskCategory,
  qualityRequirement: QualityRequirement,
  overrides?: Partial<Record<TaskCategory, number>>,
): number {
  if (overrides && overrides[task] !== undefined) {
    const val = overrides[task]!;
    if (!Number.isFinite(val) || val < 0 || val > 1) {
      throw new RangeError(
        `Invalid routing split override for "${task}": ${val}. Must be finite and within [0, 1].`,
      );
    }
    return val;
  }
  if (qualityRequirement === "must stay frontier") {
    return 0;
  }
  return DEFAULT_ROUTING_EASY_SPLIT[task];
}

export function evaluateCommittedCapacity(
  optimizedMonthlyCost: CalcDecimalValue,
  discountPct: number,
): {
  discountPct: CalcDecimalValue;
  committedMonthlyCost: CalcDecimalValue;
  additionalSavings: CalcDecimalValue;
} {
  const pct = toDecimal(Math.min(90, Math.max(0, discountPct)));
  const additionalSavings = optimizedMonthlyCost.times(pct).dividedBy(ONE_HUNDRED);
  const committedMonthlyCost = maxZero(optimizedMonthlyCost.minus(additionalSavings));
  return { discountPct: pct, committedMonthlyCost, additionalSavings };
}
