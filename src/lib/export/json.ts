import type { ExportableReportData } from "@/lib/export/types";

/**
 * Deterministic, allowlisted JSON exporter.
 * Explicitly constructs every emitted property so unexpected fields
 * (privateNotes, tokens, hashes, internal IDs, PII) can never leak.
 */
export function generateReportJson(data: ExportableReportData): string {
  const sanitized = {
    schemaVersion: data.schemaVersion,
    title: data.title,
    isPublic: data.isPublic,
    currency: "USD" as const,
    pricingVersion: data.pricingVersion,
    pricingLastVerifiedDate: data.pricingLastVerifiedDate,
    ...(data.createdAt ? { createdAt: data.createdAt } : {}),
    savingsTier: data.savingsTier,
    hasUnverifiedModels: data.hasUnverifiedModels,
    unqualifiedRecommendationCount: data.unqualifiedRecommendationCount,
    pricedWorkloadCount: data.pricedWorkloadCount,
    unpricedWorkloadCount: data.unpricedWorkloadCount,
    totals: {
      baselineMonthlyCostUsd: data.totals.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: data.totals.optimizedMonthlyCostUsd,
      monthlySavingsUsd: data.totals.monthlySavingsUsd,
      annualSavingsUsd: data.totals.annualSavingsUsd,
      savingsPercentage: data.totals.savingsPercentage,
      committedDiscountPct: data.totals.committedDiscountPct,
      committedScenarioMonthlyCostUsd:
        data.totals.committedScenarioMonthlyCostUsd,
      committedScenarioAdditionalSavingsUsd:
        data.totals.committedScenarioAdditionalSavingsUsd,
    },
    leverContributions: {
      modelOptimizationUsd: data.leverContributions.modelOptimizationUsd,
      promptCachingUsd: data.leverContributions.promptCachingUsd,
      batchProcessingUsd: data.leverContributions.batchProcessingUsd,
    },
    spendByWorkload: data.spendByWorkload.map((entry) => ({
      key: entry.key,
      label: entry.label,
      baselineMonthlyCostUsd: entry.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: entry.optimizedMonthlyCostUsd,
      monthlySavingsUsd: entry.monthlySavingsUsd,
    })),
    spendByProvider: data.spendByProvider.map((entry) => ({
      key: entry.key,
      label: entry.label,
      baselineMonthlyCostUsd: entry.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: entry.optimizedMonthlyCostUsd,
      monthlySavingsUsd: entry.monthlySavingsUsd,
    })),
    spendByModel: data.spendByModel.map((entry) => ({
      key: entry.key,
      label: entry.label,
      baselineMonthlyCostUsd: entry.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: entry.optimizedMonthlyCostUsd,
      monthlySavingsUsd: entry.monthlySavingsUsd,
    })),
    topRecommendations: data.topRecommendations.map((rec) => ({
      workloadId: rec.workloadId,
      workloadName: rec.workloadName,
      title: rec.title,
      action: rec.action,
      rationale: rec.rationale,
      estimatedMonthlySavingsUsd: rec.estimatedMonthlySavingsUsd,
      difficulty: rec.difficulty,
      tradeOffs: rec.tradeOffs,
      validationStep: rec.validationStep,
    })),
    workloads: data.workloads.map((w) => ({
      workloadName: w.workloadName,
      provider: w.provider,
      model: w.model,
      monthlyRequests: w.monthlyRequests,
      avgInputTokensPerRequest: w.avgInputTokensPerRequest,
      avgOutputTokensPerRequest: w.avgOutputTokensPerRequest,
      taskCategory: w.taskCategory,
      qualityRequirement: w.qualityRequirement,
      repeatedPrefixPercentage: w.repeatedPrefixPercentage,
      batchEligiblePercentage: w.batchEligiblePercentage,
      latencySensitive: w.latencySensitive,
      status: w.status,
      pricingSource: w.pricingSource,
      recommendationQualified: w.recommendationQualified,
      baselineMonthlyCostUsd: w.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: w.optimizedMonthlyCostUsd,
      monthlySavingsUsd: w.monthlySavingsUsd,
      chosenStrategy: w.chosenStrategy,
      targetModelName: w.targetModelName,
      oneSentenceReason: w.oneSentenceReason,
      conditionalWarnings: [...w.conditionalWarnings],
    })),
    disclaimers: [...data.disclaimers],
  };

  return JSON.stringify(sanitized, null, 2);
}
