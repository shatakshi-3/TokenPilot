import type {
  AggregateEntry,
  PortfolioReport,
  Recommendation,
} from "@/lib/cost-engine/types";
import {
  PRICING_LAST_VERIFIED_DATE,
  PRICING_REGISTRY_VERSION,
} from "@/lib/pricing/catalog";
import type {
  ProviderId,
  QualityRequirement,
  TaskCategory,
} from "@/lib/pricing/types";
import type { PublicReportDto } from "@/lib/reports/types";

export interface ExportableWorkload {
  workloadName: string;
  provider: ProviderId;
  model: string;
  monthlyRequests: number;
  avgInputTokensPerRequest: number;
  avgOutputTokensPerRequest: number;
  taskCategory: TaskCategory;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPercentage: number;
  batchEligiblePercentage: number;
  latencySensitive: boolean;
  status: "calculated" | "pricing_unavailable";
  pricingSource: "registry" | "user_provided" | "unavailable";
  recommendationQualified: boolean;
  baselineMonthlyCostUsd: string;
  optimizedMonthlyCostUsd: string;
  monthlySavingsUsd: string;
  chosenStrategy: string;
  targetModelName: string;
  oneSentenceReason: string;
  conditionalWarnings: string[];
}

/**
 * Strictly sanitized export DTO shared across Markdown, JSON, Copy Summary,
 * offline /results exports, and public /r/[publicId] downloads.
 * Client-safe (zero server-only, zero DB, zero crypto imports).
 * NEVER includes privateNotes, manageToken, manage_token_hash, internal id, email, company, or role.
 */
export interface ExportableReportData {
  schemaVersion: "1.0";
  title: string;
  isPublic: boolean;
  currency: "USD";
  pricingVersion: string;
  pricingLastVerifiedDate: string;
  createdAt?: string;
  savingsTier: "high" | "standard" | "low";
  hasUnverifiedModels: boolean;
  unqualifiedRecommendationCount: number;
  pricedWorkloadCount: number;
  unpricedWorkloadCount: number;
  totals: {
    baselineMonthlyCostUsd: string;
    optimizedMonthlyCostUsd: string;
    monthlySavingsUsd: string;
    annualSavingsUsd: string;
    savingsPercentage: string;
    committedDiscountPct: string;
    committedScenarioMonthlyCostUsd: string;
    committedScenarioAdditionalSavingsUsd: string;
  };
  leverContributions: {
    modelOptimizationUsd: string;
    promptCachingUsd: string;
    batchProcessingUsd: string;
  };
  spendByWorkload: AggregateEntry[];
  spendByProvider: AggregateEntry[];
  spendByModel: AggregateEntry[];
  topRecommendations: Recommendation[];
  workloads: ExportableWorkload[];
  disclaimers: string[];
}

export function publicReportToExportData(
  report: PublicReportDto,
): ExportableReportData {
  return {
    schemaVersion: "1.0",
    title: report.title,
    isPublic: true,
    currency: "USD",
    pricingVersion: report.pricingVersion,
    pricingLastVerifiedDate: report.summaryBreakdown.pricingLastVerifiedDate,
    createdAt: report.createdAt,
    savingsTier: report.savingsTier,
    hasUnverifiedModels: report.hasUnverifiedModels,
    unqualifiedRecommendationCount:
      report.summaryBreakdown.unqualifiedRecommendationCount,
    pricedWorkloadCount: report.summaryBreakdown.pricedWorkloadCount,
    unpricedWorkloadCount: report.summaryBreakdown.unpricedWorkloadCount,
    totals: {
      baselineMonthlyCostUsd: report.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: report.optimizedMonthlyCostUsd,
      monthlySavingsUsd: report.monthlySavingsUsd,
      annualSavingsUsd: report.annualSavingsUsd,
      savingsPercentage: report.savingsPercentage,
      committedDiscountPct: report.committedDiscountPct,
      committedScenarioMonthlyCostUsd: report.committedScenarioMonthlyCostUsd,
      committedScenarioAdditionalSavingsUsd:
        report.committedScenarioAdditionalSavingsUsd,
    },
    leverContributions: {
      modelOptimizationUsd:
        report.summaryBreakdown.leverContributions.modelOptimizationUsd,
      promptCachingUsd:
        report.summaryBreakdown.leverContributions.promptCachingUsd,
      batchProcessingUsd:
        report.summaryBreakdown.leverContributions.batchProcessingUsd,
    },
    spendByWorkload: report.summaryBreakdown.spendByWorkload,
    spendByProvider: report.summaryBreakdown.spendByProvider,
    spendByModel: report.summaryBreakdown.spendByModel,
    topRecommendations: report.summaryBreakdown.topRecommendations,
    workloads: report.workloads.map((w) => ({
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
      status: w.lineResult.status,
      pricingSource: w.lineResult.pricingSource,
      recommendationQualified: w.lineResult.recommendationQualified,
      baselineMonthlyCostUsd: w.lineResult.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: w.lineResult.optimizedMonthlyCostUsd,
      monthlySavingsUsd: w.lineResult.monthlySavingsUsd,
      chosenStrategy: w.lineResult.pipeline.chosenStrategy,
      targetModelName: w.lineResult.pipeline.targetModelName,
      oneSentenceReason: w.lineResult.oneSentenceReason,
      conditionalWarnings: [...w.lineResult.conditionalWarnings],
    })),
    disclaimers: [...report.summaryBreakdown.disclaimers],
  };
}

export function portfolioReportToExportData(
  report: PortfolioReport,
  workloads: ReadonlyArray<{
    workloadName: string;
    provider: ProviderId;
    model: string;
    monthlyRequests: number;
    avgInputTokensPerRequest: number;
    avgOutputTokensPerRequest: number;
    taskCategory: TaskCategory;
    qualityRequirement: QualityRequirement;
    repeatedPrefixPercentage: number;
    batchEligiblePercentage: number;
    latencySensitive: boolean;
  }>,
  title = "LLM Cost Analysis",
): ExportableReportData {
  return {
    schemaVersion: "1.0",
    title: title.trim().slice(0, 120) || "LLM Cost Analysis",
    isPublic: false,
    currency: "USD",
    pricingVersion: PRICING_REGISTRY_VERSION,
    pricingLastVerifiedDate: PRICING_LAST_VERIFIED_DATE,
    savingsTier: report.savingsTier,
    hasUnverifiedModels: report.hasUnverifiedModels,
    unqualifiedRecommendationCount: report.unqualifiedRecommendationCount,
    pricedWorkloadCount: report.pricedWorkloadCount,
    unpricedWorkloadCount: report.unpricedWorkloadCount,
    totals: {
      baselineMonthlyCostUsd: report.totals.baselineMonthlyCostUsd,
      optimizedMonthlyCostUsd: report.totals.optimizedMonthlyCostUsd,
      monthlySavingsUsd: report.totals.monthlySavingsUsd,
      annualSavingsUsd: report.totals.annualSavingsUsd,
      savingsPercentage: report.totals.savingsPercentage,
      committedDiscountPct: report.totals.committedDiscountPct,
      committedScenarioMonthlyCostUsd:
        report.totals.committedScenarioMonthlyCostUsd,
      committedScenarioAdditionalSavingsUsd:
        report.totals.committedScenarioAdditionalSavingsUsd,
    },
    leverContributions: {
      modelOptimizationUsd: report.leverContributions.modelOptimizationUsd,
      promptCachingUsd: report.leverContributions.promptCachingUsd,
      batchProcessingUsd: report.leverContributions.batchProcessingUsd,
    },
    spendByWorkload: report.spendByWorkload,
    spendByProvider: report.spendByProvider,
    spendByModel: report.spendByModel,
    topRecommendations: report.topRecommendations,
    workloads: report.lines.map((line, idx) => {
      const input = workloads[idx];
      return {
        workloadName: line.workloadName,
        provider: line.provider,
        model: line.model,
        monthlyRequests: input?.monthlyRequests ?? 0,
        avgInputTokensPerRequest: input?.avgInputTokensPerRequest ?? 0,
        avgOutputTokensPerRequest: input?.avgOutputTokensPerRequest ?? 0,
        taskCategory: input?.taskCategory ?? "chat",
        qualityRequirement: input?.qualityRequirement ?? "good enough is fine",
        repeatedPrefixPercentage: input?.repeatedPrefixPercentage ?? 0,
        batchEligiblePercentage: input?.batchEligiblePercentage ?? 0,
        latencySensitive: input?.latencySensitive ?? false,
        status: line.status,
        pricingSource: line.pricingSource,
        recommendationQualified: line.recommendationQualified,
        baselineMonthlyCostUsd: line.baselineMonthlyCostUsd,
        optimizedMonthlyCostUsd: line.optimizedMonthlyCostUsd,
        monthlySavingsUsd: line.monthlySavingsUsd,
        chosenStrategy: line.pipeline.chosenStrategy,
        targetModelName: line.pipeline.targetModelName,
        oneSentenceReason: line.oneSentenceReason,
        conditionalWarnings: [...line.conditionalWarnings],
      };
    }),
    disclaimers: [...report.disclaimers],
  };
}
