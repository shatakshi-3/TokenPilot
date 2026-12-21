import {
  TWELVE,
  ZERO,
  maxZero,
  roundMoney,
  roundPercent,
  toDecimal,
} from "@/lib/cost-engine/decimal";
import { calculateWorkloadLine } from "@/lib/cost-engine/pipeline";
import { buildTopRecommendations } from "@/lib/cost-engine/recommendations";
import type {
  AggregateEntry,
  EngineOptions,
  LineOptimizationResult,
  PortfolioReport,
  WorkloadInput,
} from "@/lib/cost-engine/types";
import type { ModelPricingEntry } from "@/lib/pricing/types";

function aggregateBy(
  lines: ReadonlyArray<LineOptimizationResult>,
  getKey: (line: LineOptimizationResult) => { key: string; label: string },
): AggregateEntry[] {
  const map = new Map<
    string,
    { label: string; baseline: ReturnType<typeof toDecimal>; optimized: ReturnType<typeof toDecimal> }
  >();

  for (const line of lines) {
    if (line.status !== "calculated") continue;
    const { key, label } = getKey(line);
    const existing = map.get(key) ?? { label, baseline: ZERO, optimized: ZERO };
    existing.baseline = existing.baseline.plus(toDecimal(line.baselineMonthlyCostUsd));
    existing.optimized = existing.optimized.plus(toDecimal(line.optimizedMonthlyCostUsd));
    map.set(key, existing);
  }

  return Array.from(map.entries())
    .map(([key, value]) => ({
      key,
      label: value.label,
      baselineMonthlyCostUsd: roundMoney(value.baseline),
      optimizedMonthlyCostUsd: roundMoney(value.optimized),
      monthlySavingsUsd: roundMoney(maxZero(value.baseline.minus(value.optimized))),
    }))
    .sort((a, b) =>
      toDecimal(b.baselineMonthlyCostUsd).comparedTo(
        toDecimal(a.baselineMonthlyCostUsd),
      ),
    );
}

/**
 * Deterministic entry point for TokenPilot's cost calculation engine.
 * Pure TypeScript, zero network I/O, zero LLM calls.
 */
export function calculateReport(
  workloads: ReadonlyArray<WorkloadInput>,
  registry: ReadonlyArray<ModelPricingEntry>,
  options: EngineOptions = {},
): PortfolioReport {
  const committedDiscountPct = options.committedDiscountPct ?? 20;
  const highThreshold = options.highSavingsThresholdUsd ?? 1000;
  const lowThreshold = options.lowSavingsThresholdUsd ?? 50;

  const lines = workloads.map((w) => calculateWorkloadLine(w, registry, options));

  let totalBaselineInput = ZERO;
  let totalBaselineOutput = ZERO;
  let totalBaseline = ZERO;
  let totalOptimized = ZERO;
  let totalModelStep = ZERO;
  let totalCacheStep = ZERO;
  let totalBatchStep = ZERO;
  let totalCommittedCost = ZERO;
  let totalCommittedSavings = ZERO;

  let pricedCount = 0;
  let unpricedCount = 0;

  for (const line of lines) {
    if (line.status === "pricing_unavailable") {
      unpricedCount += 1;
      continue;
    }
    pricedCount += 1;
    totalBaselineInput = totalBaselineInput.plus(toDecimal(line.baselineInputCostUsd));
    totalBaselineOutput = totalBaselineOutput.plus(toDecimal(line.baselineOutputCostUsd));
    totalBaseline = totalBaseline.plus(toDecimal(line.baselineMonthlyCostUsd));
    totalOptimized = totalOptimized.plus(toDecimal(line.optimizedMonthlyCostUsd));
    totalModelStep = totalModelStep.plus(toDecimal(line.pipeline.modelStepSavingsUsd));
    totalCacheStep = totalCacheStep.plus(toDecimal(line.pipeline.cacheStepSavingsUsd));
    totalBatchStep = totalBatchStep.plus(toDecimal(line.pipeline.batchStepSavingsUsd));
    totalCommittedCost = totalCommittedCost.plus(
      toDecimal(line.committedCapacity.monthlyCostUsd),
    );
    totalCommittedSavings = totalCommittedSavings.plus(
      toDecimal(line.committedCapacity.additionalSavingsUsd),
    );
  }

  const totalMonthlySavings = maxZero(totalBaseline.minus(totalOptimized));
  const totalAnnualSavings = totalMonthlySavings.times(TWELVE);
  const savingsPercentage = totalBaseline.isZero()
    ? ZERO
    : totalMonthlySavings.dividedBy(totalBaseline).times(100);

  const savingsNum = totalMonthlySavings.toNumber();
  const savingsTier: PortfolioReport["savingsTier"] =
    savingsNum > highThreshold
      ? "high"
      : savingsNum < lowThreshold
        ? "low"
        : "standard";

  const hasUnverifiedModels =
    unpricedCount > 0 ||
    lines.some((line) => line.pricingSource === "user_provided");
  const unqualifiedRecommendationCount = lines.filter(
    (line) => !line.recommendationQualified,
  ).length;

  const disclaimers = [
    "All monetary values are USD estimates based on input assumptions and published per-token pricing — not invoices or contractual guarantees.",
    "Annualized savings linearly extrapolate monthly projections (×12) and do not account for traffic growth or future provider price changes.",
    "Model downgrades and routing require validation on your own prompt evaluation dataset before switching production traffic.",
    "Illustrative 20% committed-capacity scenario is calculated separately on top of core optimized spend — eligibility and actual discount must be confirmed.",
  ];
  if (hasUnverifiedModels) {
    disclaimers.push(
      "One or more workload lines use unverified custom rates or have unavailable registry pricing (never assumed to be $0).",
    );
  }

  if (unqualifiedRecommendationCount > 0) {
    disclaimers.push(
      `${unqualifiedRecommendationCount} workload line(s) carry conditional pricing caveats (e.g., long-context thresholds, cache storage fees, regional premiums, or unconfirmed off-peak scheduling) and should NOT be treated as unqualified recommendations.`,
    );
  }

  return {
    currency: "USD",
    savingsTier,
    hasUnverifiedModels,
    unqualifiedRecommendationCount,
    pricedWorkloadCount: pricedCount,
    unpricedWorkloadCount: unpricedCount,
    totals: {
      baselineInputCostUsd: roundMoney(totalBaselineInput),
      baselineOutputCostUsd: roundMoney(totalBaselineOutput),
      baselineMonthlyCostUsd: roundMoney(totalBaseline),
      optimizedMonthlyCostUsd: roundMoney(totalOptimized),
      monthlySavingsUsd: roundMoney(totalMonthlySavings),
      annualSavingsUsd: roundMoney(totalAnnualSavings),
      savingsPercentage: roundPercent(savingsPercentage),
      committedDiscountPct: toDecimal(committedDiscountPct).toFixed(2),
      committedScenarioMonthlyCostUsd: roundMoney(totalCommittedCost),
      committedScenarioAdditionalSavingsUsd: roundMoney(totalCommittedSavings),
    },
    leverContributions: {
      modelOptimizationUsd: roundMoney(totalModelStep),
      promptCachingUsd: roundMoney(totalCacheStep),
      batchProcessingUsd: roundMoney(totalBatchStep),
    },
    spendByWorkload: aggregateBy(lines, (line) => ({
      key: line.workloadId,
      label: line.workloadName,
    })),
    spendByProvider: aggregateBy(lines, (line) => ({
      key: line.provider,
      label: line.provider,
    })),
    spendByModel: aggregateBy(lines, (line) => ({
      key: `${line.provider}/${line.model}`,
      label: line.model,
    })),
    topRecommendations: buildTopRecommendations(lines, 3),
    lines,
    disclaimers,
  };
}

export * from "@/lib/cost-engine/types";
export {
  formatUsd,
  formatUsdExact,
  formatConservationEquation,
  formatTokenCount,
} from "@/lib/cost-engine/format";
