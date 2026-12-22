import type {
  AggregateEntry,
  LineOptimizationResult,
  Recommendation,
} from "@/lib/cost-engine/types";
import type {
  ProviderId,
  QualityRequirement,
  TaskCategory,
} from "@/lib/pricing/types";

export interface ReportSummaryBreakdown {
  leverContributions: {
    modelOptimizationUsd: string;
    promptCachingUsd: string;
    batchProcessingUsd: string;
  };
  spendByWorkload: AggregateEntry[];
  spendByProvider: AggregateEntry[];
  spendByModel: AggregateEntry[];
  topRecommendations: Recommendation[];
  disclaimers: string[];
  unqualifiedRecommendationCount: number;
  pricedWorkloadCount: number;
  unpricedWorkloadCount: number;
  pricingLastVerifiedDate: string;
}

export interface PublicWorkloadDto {
  sortOrder: number;
  workloadName: string;
  provider: ProviderId;
  model: string;
  monthlyRequests: number;
  avgInputTokensPerRequest: number;
  avgOutputTokensPerRequest: number;
  maxInputTokensPerRequest?: number;
  longContextRequestSharePct?: number;
  taskCategory: TaskCategory;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPercentage: number;
  batchEligiblePercentage: number;
  latencySensitive: boolean;
  customInputPricePer1M?: string;
  customOutputPricePer1M?: string;
  lineResult: LineOptimizationResult;
}

export interface OwnerWorkloadDto extends PublicWorkloadDto {
  privateNotes: string;
}

export interface PublicReportDto {
  publicId: string;
  title: string;
  currency: "USD";
  isPublic: boolean;
  canManage: false;
  baselineMonthlyCostUsd: string;
  optimizedMonthlyCostUsd: string;
  monthlySavingsUsd: string;
  annualSavingsUsd: string;
  savingsPercentage: string;
  committedDiscountPct: string;
  committedScenarioMonthlyCostUsd: string;
  committedScenarioAdditionalSavingsUsd: string;
  savingsTier: "high" | "standard" | "low";
  hasUnverifiedModels: boolean;
  pricingVersion: string;
  summaryBreakdown: ReportSummaryBreakdown;
  workloads: PublicWorkloadDto[];
  createdAt: string;
}

export interface OwnerReportDto extends Omit<PublicReportDto, "canManage" | "workloads"> {
  canManage: true;
  workloads: OwnerWorkloadDto[];
  updatedAt: string;
}

export type AuthorizedReportResponse =
  | { access: "owner"; report: OwnerReportDto }
  | { access: "public"; report: PublicReportDto };
