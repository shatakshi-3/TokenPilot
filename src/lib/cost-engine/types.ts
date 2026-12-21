import type {
  ModelPricingEntry,
  ProviderId,
  QualityRequirement,
  QualityTier,
  TaskCategory,
} from "@/lib/pricing/types";

export interface WorkloadInput {
  id: string;
  workloadName: string;
  provider: ProviderId;
  model: string;
  monthlyRequests: number;
  avgInputTokensPerRequest: number;
  avgOutputTokensPerRequest: number;
  /** Optional per-request maximum input tokens (required to prove short-context eligibility) */
  maxInputTokensPerRequest?: number;
  /** Optional share (0..100%) of requests exceeding a model's long-context threshold */
  longContextRequestSharePct?: number;
  taskCategory: TaskCategory;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPercentage: number;
  batchEligiblePercentage: number;
  latencySensitive: boolean;
  /** Optional explicit user-supplied USD rates when registry pricing is unavailable */
  customInputPricePer1M?: string;
  customOutputPricePer1M?: string;
  privateNotes?: string;
}

export interface EngineOptions {
  /** Fraction of repeated prefix tokens assumed to incur a cache write (default 0.05 = 1 write per 20 reqs) */
  cacheWriteFraction?: number;
  /** Override easy-request routing splits per task type (0..1) */
  routingSplitOverrides?: Partial<Record<TaskCategory, number>>;
  /** Illustrative committed-capacity discount percentage (default 20) */
  committedDiscountPct?: number;
  /** Monthly savings threshold above which savingsTier = 'high' (default 1000 USD) */
  highSavingsThresholdUsd?: number;
  /** Monthly savings threshold below which savingsTier = 'low' (default 50 USD) */
  lowSavingsThresholdUsd?: number;
  /**
   * DeepSeek schedule policy (NEVER silently defaults to off-peak!).
   * - "conservative-peak" (default): excludes off-peak-only entries from automatic recommendations
   * - "off-peak": explicitly confirms workloads execute outside UTC peak windows
   */
  deepseekScheduleMode?: "conservative-peak" | "off-peak";
  /** Optional UTC execution timestamp; only applies to single-timestamp workloads */
  executionTimestampUtc?: Date | string;
  /**
   * Describes whether executionTimestampUtc represents the whole workload.
   * Recurring, mixed, or unknown workloads NEVER silently receive off-peak pricing.
   */
  workloadExecutionPattern?: "single-timestamp" | "recurring" | "mixed" | "unknown";
  /**
   * Whether Mistral regional EU/global endpoint (+10%) applies.
   * Only strict boolean `false` confirms global endpoint; missing/invalid stays "unconfirmed".
   */
  mistralRegionalEndpoint?: boolean | "unconfirmed";
}

export interface TokenCostBreakdown {
  inputCostUsd: string;
  outputCostUsd: string;
  totalCostUsd: string;
}

export interface ModelAlternative {
  modelId: string;
  provider: ProviderId;
  providerLabel: string;
  modelName: string;
  qualityTier: QualityTier;
  monthlyCostUsd: string;
  monthlySavingsVsCurrentUsd: string;
  tradeOff: string;
  pricingSourceUrl: string | null;
  dataStatus: ModelPricingEntry["dataStatus"];
}

export type ActiveModelStrategy = "keep" | "downgrade" | "routing";

export type CompatibilityNote =
  | "stacked_verified"
  | "not_stacked_unsupported"
  | "not_stacked_unverified"
  | "not_applicable";

export interface LineOptimizationResult {
  workloadId: string;
  workloadName: string;
  provider: ProviderId;
  model: string;
  status: "calculated" | "pricing_unavailable";
  pricingSource: "registry" | "user_provided" | "unavailable";
  /** False when conditional pricing caveats or unverified custom rates apply */
  recommendationQualified: boolean;
  /** Explicit conditional-pricing warnings blocking unqualified savings claims */
  conditionalWarnings: string[];
  currency: "USD";

  monthlyInputTokens: string;
  monthlyOutputTokens: string;

  baselineInputCostUsd: string;
  baselineOutputCostUsd: string;
  baselineMonthlyCostUsd: string;
  optimizedMonthlyCostUsd: string;
  monthlySavingsUsd: string;
  annualSavingsUsd: string;
  savingsPercentage: string;

  // Standalone lever results (against baseline M0 — informational only, NEVER summed!)
  standaloneLevers: {
    downgradeSavingsUsd: string;
    cachingSavingsUsd: string;
    batchSavingsUsd: string;
    routingSavingsUsd: string;
  };

  // Sequential non-double-counting pipeline contributions
  pipeline: {
    chosenStrategy: ActiveModelStrategy;
    targetModelId: string | null;
    targetModelName: string;
    routingSmallModelId: string | null;
    routingSmallModelName: string | null;
    routingEasyShare: number;
    modelStepSavingsUsd: string;
    cacheStepSavingsUsd: string;
    batchStepSavingsUsd: string;
    cacheBatchCompatibility: CompatibilityNote;
    caveats: string[];
  };

  // Separate illustrative committed-capacity scenario on top of optimizedMonthlyCostUsd
  committedCapacity: {
    discountPct: string;
    monthlyCostUsd: string;
    additionalSavingsUsd: string;
    disclaimer: string;
  };

  oneSentenceReason: string;
  topModelOptions: ModelAlternative[];
}

export interface AggregateEntry {
  key: string;
  label: string;
  baselineMonthlyCostUsd: string;
  optimizedMonthlyCostUsd: string;
  monthlySavingsUsd: string;
}

export interface Recommendation {
  workloadId: string;
  workloadName: string;
  title: string;
  action: string;
  rationale: string;
  estimatedMonthlySavingsUsd: string;
  difficulty: "low" | "medium" | "high";
  tradeOffs: string;
  validationStep: string;
}

export interface PortfolioReport {
  currency: "USD";
  savingsTier: "high" | "standard" | "low";
  hasUnverifiedModels: boolean;
  unqualifiedRecommendationCount: number;
  pricedWorkloadCount: number;
  unpricedWorkloadCount: number;

  totals: {
    baselineInputCostUsd: string;
    baselineOutputCostUsd: string;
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
  lines: LineOptimizationResult[];
  disclaimers: string[];
}
