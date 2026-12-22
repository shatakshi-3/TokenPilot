import "server-only";
import { createHash } from "node:crypto";
import type { PortfolioReport } from "@/lib/cost-engine/types";
import {
  MODEL_CATALOG,
  PRICING_LAST_VERIFIED_DATE,
  PRICING_REGISTRY_VERSION,
} from "@/lib/pricing/catalog";
import type {
  ModelPricingEntry,
  ProviderId,
  QualityRequirement,
  TaskCategory,
} from "@/lib/pricing/types";
import type {
  AuthorizedReportResponse,
  OwnerReportDto,
  OwnerWorkloadDto,
  PublicReportDto,
  PublicWorkloadDto,
  ReportSummaryBreakdown,
} from "@/lib/reports/types";
import {
  generateManageToken,
  generatePublicId,
  hashManageToken,
  isValidPublicId,
  verifyManageToken,
} from "@/lib/security/manage-token";
import type { WorkloadLineInput } from "@/lib/validation/workload";

export class DatabaseUnavailableError extends Error {
  constructor(message = "Database is currently unavailable.") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

export class PricingSnapshotConflictError extends Error {
  constructor(version: string) {
    super(
      `Pricing snapshot conflict for version "${version}". Pricing snapshots are immutable; bump PRICING_REGISTRY_VERSION before saving changed prices.`,
    );
    this.name = "PricingSnapshotConflictError";
  }
}

export class ReportNotFoundError extends Error {
  constructor() {
    super("Report not found.");
    this.name = "ReportNotFoundError";
  }
}

export class UnauthorizedReportError extends Error {
  constructor() {
    super("Owner management token is missing or invalid.");
    this.name = "UnauthorizedReportError";
  }
}

// Explicit non-sensitive column allowlists — NEVER use SELECT *
export const PUBLIC_REPORT_COLUMNS = [
  "public_id",
  "title",
  "currency",
  "baseline_monthly_cost",
  "optimized_monthly_cost",
  "monthly_savings",
  "annual_savings",
  "savings_percentage",
  "committed_discount_pct",
  "committed_scenario_monthly_cost",
  "committed_scenario_savings",
  "savings_tier",
  "summary_breakdown",
  "pricing_version",
  "has_unverified_models",
  "is_public",
  "created_at",
].join(",");

export const OWNER_REPORT_COLUMNS = [
  "id",
  "manage_token_hash",
  PUBLIC_REPORT_COLUMNS,
  "updated_at",
].join(",");

export const PUBLIC_WORKLOAD_COLUMNS = [
  "sort_order",
  "workload_name",
  "provider",
  "model",
  "monthly_requests",
  "input_tokens_per_request",
  "output_tokens_per_request",
  "max_input_tokens_per_request",
  "long_context_request_share_pct",
  "task_category",
  "quality_requirement",
  "repeated_prefix_percentage",
  "batch_eligible_percentage",
  "latency_sensitive",
  "custom_input_price_per_1m",
  "custom_output_price_per_1m",
  "line_result",
].join(",");

export const OWNER_WORKLOAD_COLUMNS = `${PUBLIC_WORKLOAD_COLUMNS},private_notes`;

export interface PricingSnapshotInput {
  pricingVersion: string;
  currency: "USD";
  snapshotData: ReadonlyArray<ModelPricingEntry>;
  verifiedAt: string;
  status: "verified" | "mixed" | "illustrative";
}

export interface DbErrorLike {
  code?: string;
  message?: string;
}

export interface DbResult<T> {
  data: T | null;
  error: DbErrorLike | null;
}

/**
 * Minimal structural subset of SupabaseClient so unit/integration tests can
 * mock queries cleanly without requiring a live Postgres connection.
 */
export interface ReportsDbClient {
  from(table: "pricing_snapshots" | "reports" | "workloads"): {
    select(columns: string): DbSelectBuilder;
    insert(values: Record<string, unknown> | Record<string, unknown>[]): DbInsertBuilder;
    update(values: Record<string, unknown>): DbFilterBuilder;
    delete(): DbFilterBuilder;
  };
}

export interface DbSelectBuilder {
  eq(column: string, value: unknown): DbSelectBuilder;
  order(column: string, options?: { ascending?: boolean }): Promise<DbResult<Record<string, unknown>[]>>;
  maybeSingle(): Promise<DbResult<Record<string, unknown>>>;
}

export interface DbInsertBuilder {
  select(columns: string): {
    single(): Promise<DbResult<Record<string, unknown>>>;
  };
  then?: Promise<DbResult<unknown>>["then"];
}

export interface DbFilterBuilder {
  eq(column: string, value: unknown): DbFilterBuilder;
  select(columns: string): {
    maybeSingle(): Promise<DbResult<Record<string, unknown>>>;
  };
}

/** Deterministic key-sorted JSON serialization for snapshot immutability checks. */
export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries: string[] = [];
  for (const key of sortedKeys) {
    const item = record[key];
    if (item === undefined) continue;
    entries.push(`${JSON.stringify(key)}:${canonicalizeJson(item)}`);
  }
  return `{${entries.join(",")}}`;
}

export function computeSnapshotContentHash(snapshot: PricingSnapshotInput): string {
  const canonicalPayload = canonicalizeJson({
    pricingVersion: snapshot.pricingVersion,
    currency: snapshot.currency,
    verifiedAt: snapshot.verifiedAt,
    status: snapshot.status,
    snapshotData: snapshot.snapshotData,
  });
  return createHash("sha256").update(canonicalPayload, "utf8").digest("hex");
}

function getDefaultSnapshotInput(): PricingSnapshotInput {
  return {
    pricingVersion: PRICING_REGISTRY_VERSION,
    currency: "USD",
    snapshotData: MODEL_CATALOG,
    verifiedAt: PRICING_LAST_VERIFIED_DATE,
    status: "verified",
  };
}

function assertSnapshotMatches(
  existing: Record<string, unknown>,
  incoming: PricingSnapshotInput,
  incomingHash: string,
): void {
  const existingHash =
    typeof existing.content_hash === "string" ? existing.content_hash : null;

  if (existingHash && existingHash !== incomingHash) {
    throw new PricingSnapshotConflictError(incoming.pricingVersion);
  }

  const existingCanonical = canonicalizeJson({
    pricingVersion: String(existing.pricing_version ?? ""),
    currency: String(existing.currency ?? ""),
    verifiedAt: String(existing.verified_at ?? ""),
    status: String(existing.status ?? ""),
    snapshotData: existing.snapshot_data,
  });
  const incomingCanonical = canonicalizeJson({
    pricingVersion: incoming.pricingVersion,
    currency: incoming.currency,
    verifiedAt: incoming.verifiedAt,
    status: incoming.status,
    snapshotData: incoming.snapshotData,
  });

  if (existingCanonical !== incomingCanonical) {
    throw new PricingSnapshotConflictError(incoming.pricingVersion);
  }
}

/**
 * Immutable & idempotent pricing snapshot registration.
 * - If version does not exist → INSERT (never overwrite/upsert).
 * - If version exists with identical content → no-op.
 * - If version exists with different content → throws PricingSnapshotConflictError (409).
 */
export async function ensureImmutablePricingSnapshot(
  client: ReportsDbClient,
  snapshot: PricingSnapshotInput = getDefaultSnapshotInput(),
): Promise<string> {
  const contentHash = computeSnapshotContentHash(snapshot);

  const lookup = await client
    .from("pricing_snapshots")
    .select("pricing_version, currency, snapshot_data, verified_at, status, content_hash")
    .eq("pricing_version", snapshot.pricingVersion)
    .maybeSingle();

  if (lookup.error) {
    throw new DatabaseUnavailableError("Unable to verify pricing snapshot.");
  }

  if (lookup.data) {
    assertSnapshotMatches(lookup.data, snapshot, contentHash);
    return contentHash;
  }

  const insertResult = await (client.from("pricing_snapshots").insert({
    pricing_version: snapshot.pricingVersion,
    currency: snapshot.currency,
    snapshot_data: snapshot.snapshotData,
    verified_at: snapshot.verifiedAt,
    status: snapshot.status,
    content_hash: contentHash,
  }) as unknown as Promise<DbResult<unknown>>);

  if (insertResult.error) {
    if (insertResult.error.code === "23505") {
      // Concurrent insertion race — verify existing row matches byte-for-byte
      const recheck = await client
        .from("pricing_snapshots")
        .select("pricing_version, currency, snapshot_data, verified_at, status, content_hash")
        .eq("pricing_version", snapshot.pricingVersion)
        .maybeSingle();
      if (recheck.error || !recheck.data) {
        throw new DatabaseUnavailableError("Unable to verify pricing snapshot.");
      }
      assertSnapshotMatches(recheck.data, snapshot, contentHash);
      return contentHash;
    }
    throw new DatabaseUnavailableError("Unable to persist pricing snapshot.");
  }

  return contentHash;
}

function toStringNum(value: unknown, fallback = "0.0000"): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return fallback;
}

function toOptionalNum(value: unknown): number | undefined {
  if (value === null || value === undefined) return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function toOptionalString(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  return String(value);
}

function sanitizeSummaryBreakdown(raw: unknown): ReportSummaryBreakdown {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const levers =
    obj.leverContributions && typeof obj.leverContributions === "object"
      ? (obj.leverContributions as Record<string, unknown>)
      : {};

  return {
    leverContributions: {
      modelOptimizationUsd: toStringNum(levers.modelOptimizationUsd),
      promptCachingUsd: toStringNum(levers.promptCachingUsd),
      batchProcessingUsd: toStringNum(levers.batchProcessingUsd),
    },
    spendByWorkload: Array.isArray(obj.spendByWorkload) ? obj.spendByWorkload : [],
    spendByProvider: Array.isArray(obj.spendByProvider) ? obj.spendByProvider : [],
    spendByModel: Array.isArray(obj.spendByModel) ? obj.spendByModel : [],
    topRecommendations: Array.isArray(obj.topRecommendations)
      ? obj.topRecommendations
      : [],
    disclaimers: Array.isArray(obj.disclaimers)
      ? obj.disclaimers.map((d) => String(d))
      : [],
    unqualifiedRecommendationCount: Number(obj.unqualifiedRecommendationCount ?? 0),
    pricedWorkloadCount: Number(obj.pricedWorkloadCount ?? 0),
    unpricedWorkloadCount: Number(obj.unpricedWorkloadCount ?? 0),
    pricingLastVerifiedDate: String(
      obj.pricingLastVerifiedDate ?? PRICING_LAST_VERIFIED_DATE,
    ),
  };
}

function mapPublicWorkload(row: Record<string, unknown>): PublicWorkloadDto {
  return {
    sortOrder: Number(row.sort_order ?? 0),
    workloadName: String(row.workload_name ?? ""),
    provider: row.provider as ProviderId,
    model: String(row.model ?? ""),
    monthlyRequests: Number(row.monthly_requests ?? 0),
    avgInputTokensPerRequest: Number(row.input_tokens_per_request ?? 0),
    avgOutputTokensPerRequest: Number(row.output_tokens_per_request ?? 0),
    maxInputTokensPerRequest: toOptionalNum(row.max_input_tokens_per_request),
    longContextRequestSharePct: toOptionalNum(row.long_context_request_share_pct),
    taskCategory: row.task_category as TaskCategory,
    qualityRequirement: row.quality_requirement as QualityRequirement,
    repeatedPrefixPercentage: Number(row.repeated_prefix_percentage ?? 0),
    batchEligiblePercentage: Number(row.batch_eligible_percentage ?? 0),
    latencySensitive: Boolean(row.latency_sensitive),
    customInputPricePer1M: toOptionalString(row.custom_input_price_per_1m),
    customOutputPricePer1M: toOptionalString(row.custom_output_price_per_1m),
    lineResult: row.line_result as PublicWorkloadDto["lineResult"],
  };
}

function mapOwnerWorkload(row: Record<string, unknown>): OwnerWorkloadDto {
  return {
    ...mapPublicWorkload(row),
    privateNotes: typeof row.private_notes === "string" ? row.private_notes : "",
  };
}

/** Explicit allowlist mapper — guarantees internal IDs, hashes, notes, and PII never leak. */
export function toPublicReportDto(
  row: Record<string, unknown>,
  workloadRows: ReadonlyArray<Record<string, unknown>>,
): PublicReportDto {
  return {
    publicId: String(row.public_id),
    title: String(row.title),
    currency: "USD",
    isPublic: Boolean(row.is_public),
    canManage: false,
    baselineMonthlyCostUsd: toStringNum(row.baseline_monthly_cost),
    optimizedMonthlyCostUsd: toStringNum(row.optimized_monthly_cost),
    monthlySavingsUsd: toStringNum(row.monthly_savings),
    annualSavingsUsd: toStringNum(row.annual_savings),
    savingsPercentage: toStringNum(row.savings_percentage, "0.00"),
    committedDiscountPct: toStringNum(row.committed_discount_pct, "20.00"),
    committedScenarioMonthlyCostUsd: toStringNum(row.committed_scenario_monthly_cost),
    committedScenarioAdditionalSavingsUsd: toStringNum(row.committed_scenario_savings),
    savingsTier: row.savings_tier as PublicReportDto["savingsTier"],
    hasUnverifiedModels: Boolean(row.has_unverified_models),
    pricingVersion: String(row.pricing_version),
    summaryBreakdown: sanitizeSummaryBreakdown(row.summary_breakdown),
    workloads: workloadRows.map(mapPublicWorkload),
    createdAt: String(row.created_at),
  };
}

export function toOwnerReportDto(
  row: Record<string, unknown>,
  workloadRows: ReadonlyArray<Record<string, unknown>>,
): OwnerReportDto {
  return {
    publicId: String(row.public_id),
    title: String(row.title),
    currency: "USD",
    isPublic: Boolean(row.is_public),
    canManage: true,
    baselineMonthlyCostUsd: toStringNum(row.baseline_monthly_cost),
    optimizedMonthlyCostUsd: toStringNum(row.optimized_monthly_cost),
    monthlySavingsUsd: toStringNum(row.monthly_savings),
    annualSavingsUsd: toStringNum(row.annual_savings),
    savingsPercentage: toStringNum(row.savings_percentage, "0.00"),
    committedDiscountPct: toStringNum(row.committed_discount_pct, "20.00"),
    committedScenarioMonthlyCostUsd: toStringNum(row.committed_scenario_monthly_cost),
    committedScenarioAdditionalSavingsUsd: toStringNum(row.committed_scenario_savings),
    savingsTier: row.savings_tier as OwnerReportDto["savingsTier"],
    hasUnverifiedModels: Boolean(row.has_unverified_models),
    pricingVersion: String(row.pricing_version),
    summaryBreakdown: sanitizeSummaryBreakdown(row.summary_breakdown),
    workloads: workloadRows.map(mapOwnerWorkload),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
  };
}

export interface CreateReportParams {
  title: string;
  isPublic: boolean;
  workloads: ReadonlyArray<WorkloadLineInput>;
  calculated: PortfolioReport;
  snapshot?: PricingSnapshotInput;
}

export interface CreateReportResult {
  report: OwnerReportDto;
  /** Returned ONLY to the Route Handler to set the HttpOnly cookie. NEVER serialize in JSON! */
  rawManageToken: string;
}

export async function createReportRecord(
  client: ReportsDbClient,
  params: CreateReportParams,
): Promise<CreateReportResult> {
  const snapshot = params.snapshot ?? getDefaultSnapshotInput();
  await ensureImmutablePricingSnapshot(client, snapshot);

  const publicId = generatePublicId();
  const rawManageToken = generateManageToken();
  const manageTokenHash = hashManageToken(rawManageToken);
  const { calculated } = params;

  const summaryBreakdown: ReportSummaryBreakdown = {
    leverContributions: calculated.leverContributions,
    spendByWorkload: calculated.spendByWorkload,
    spendByProvider: calculated.spendByProvider,
    spendByModel: calculated.spendByModel,
    topRecommendations: calculated.topRecommendations,
    disclaimers: calculated.disclaimers,
    unqualifiedRecommendationCount: calculated.unqualifiedRecommendationCount,
    pricedWorkloadCount: calculated.pricedWorkloadCount,
    unpricedWorkloadCount: calculated.unpricedWorkloadCount,
    pricingLastVerifiedDate: snapshot.verifiedAt,
  };

  const reportInsert = await client
    .from("reports")
    .insert({
      public_id: publicId,
      manage_token_hash: manageTokenHash,
      title: params.title,
      currency: "USD",
      baseline_monthly_cost: calculated.totals.baselineMonthlyCostUsd,
      optimized_monthly_cost: calculated.totals.optimizedMonthlyCostUsd,
      monthly_savings: calculated.totals.monthlySavingsUsd,
      annual_savings: calculated.totals.annualSavingsUsd,
      savings_percentage: calculated.totals.savingsPercentage,
      committed_discount_pct: calculated.totals.committedDiscountPct,
      committed_scenario_monthly_cost: calculated.totals.committedScenarioMonthlyCostUsd,
      committed_scenario_savings: calculated.totals.committedScenarioAdditionalSavingsUsd,
      savings_tier: calculated.savingsTier,
      summary_breakdown: summaryBreakdown,
      pricing_version: snapshot.pricingVersion,
      is_public: params.isPublic,
      has_unverified_models: calculated.hasUnverifiedModels,
    })
    .select(OWNER_REPORT_COLUMNS)
    .single();

  if (reportInsert.error || !reportInsert.data) {
    throw new DatabaseUnavailableError("Unable to save report.");
  }

  const reportId = String(reportInsert.data.id);
  const workloadRowsToInsert = params.workloads.map((w, idx) => ({
    report_id: reportId,
    sort_order: idx,
    workload_name: w.workloadName,
    provider: w.provider,
    model: w.model,
    monthly_requests: w.monthlyRequests,
    input_tokens_per_request: w.avgInputTokensPerRequest,
    output_tokens_per_request: w.avgOutputTokensPerRequest,
    max_input_tokens_per_request: w.maxInputTokensPerRequest ?? null,
    long_context_request_share_pct: w.longContextRequestSharePct ?? null,
    task_category: w.taskCategory,
    quality_requirement: w.qualityRequirement,
    repeated_prefix_percentage: w.repeatedPrefixPercentage,
    batch_eligible_percentage: w.batchEligiblePercentage,
    latency_sensitive: w.latencySensitive,
    custom_input_price_per_1m: w.customInputPricePer1M ?? null,
    custom_output_price_per_1m: w.customOutputPricePer1M ?? null,
    private_notes: w.privateNotes || null,
    line_result: calculated.lines[idx] ?? {},
  }));

  const workloadsInsert = await (client
    .from("workloads")
    .insert(workloadRowsToInsert) as unknown as Promise<DbResult<unknown>>);

  if (workloadsInsert.error) {
    // Best-effort cleanup so no orphaned report row remains
    await client
      .from("reports")
      .delete()
      .eq("id", reportId)
      .eq("manage_token_hash", manageTokenHash)
      .select("public_id")
      .maybeSingle();
    throw new DatabaseUnavailableError("Unable to save report workloads.");
  }

  return {
    report: toOwnerReportDto(reportInsert.data, workloadRowsToInsert),
    rawManageToken,
  };
}

/**
 * Authorization-enforced read in repository layer:
 * - Valid owner cookie → returns full owner DTO (private or public).
 * - Public report without valid owner cookie → safe allowlisted DTO only.
 * - Private report without valid owner cookie → returns null (404, no existence oracle).
 */
export async function getAuthorizedReport(
  client: ReportsDbClient,
  publicId: string,
  manageToken: string | null | undefined,
): Promise<AuthorizedReportResponse | null> {
  if (!isValidPublicId(publicId)) return null;

  const lookup = await client
    .from("reports")
    .select(OWNER_REPORT_COLUMNS)
    .eq("public_id", publicId)
    .maybeSingle();

  if (lookup.error) {
    throw new DatabaseUnavailableError("Unable to retrieve report.");
  }
  if (!lookup.data) return null;

  const storedHash =
    typeof lookup.data.manage_token_hash === "string"
      ? lookup.data.manage_token_hash
      : null;
  const isOwner = verifyManageToken(manageToken, storedHash);

  if (!isOwner && lookup.data.is_public !== true) {
    return null;
  }

  const reportId = String(lookup.data.id);
  const workloadsLookup = await client
    .from("workloads")
    .select(isOwner ? OWNER_WORKLOAD_COLUMNS : PUBLIC_WORKLOAD_COLUMNS)
    .eq("report_id", reportId)
    .order("sort_order", { ascending: true });

  if (workloadsLookup.error || !workloadsLookup.data) {
    throw new DatabaseUnavailableError("Unable to retrieve report workloads.");
  }

  if (isOwner) {
    return {
      access: "owner",
      report: toOwnerReportDto(lookup.data, workloadsLookup.data),
    };
  }

  return {
    access: "public",
    report: toPublicReportDto(lookup.data, workloadsLookup.data),
  };
}

/** Strict public-only projection (enforces is_public = true at query level). */
export async function getPublicReportOnly(
  client: ReportsDbClient,
  publicId: string,
): Promise<PublicReportDto | null> {
  if (!isValidPublicId(publicId)) return null;

  const lookup = await client
    .from("reports")
    .select(`id,${PUBLIC_REPORT_COLUMNS}`)
    .eq("public_id", publicId)
    .eq("is_public", true)
    .maybeSingle();

  if (lookup.error) {
    throw new DatabaseUnavailableError("Unable to retrieve public report.");
  }
  if (!lookup.data) return null;

  const reportId = String(lookup.data.id);
  const workloadsLookup = await client
    .from("workloads")
    .select(PUBLIC_WORKLOAD_COLUMNS)
    .eq("report_id", reportId)
    .order("sort_order", { ascending: true });

  if (workloadsLookup.error || !workloadsLookup.data) {
    throw new DatabaseUnavailableError("Unable to retrieve report workloads.");
  }

  return toPublicReportDto(lookup.data, workloadsLookup.data);
}

/** Owner-only update enforced inside repository via timingSafeEqual + atomic WHERE filter. */
export async function updateReportAsOwner(
  client: ReportsDbClient,
  publicId: string,
  manageToken: string | null | undefined,
  patch: { title?: string; isPublic?: boolean },
): Promise<OwnerReportDto> {
  if (!isValidPublicId(publicId)) throw new ReportNotFoundError();

  const existing = await client
    .from("reports")
    .select("id, manage_token_hash")
    .eq("public_id", publicId)
    .maybeSingle();

  if (existing.error) {
    throw new DatabaseUnavailableError("Unable to verify report ownership.");
  }
  if (!existing.data) throw new ReportNotFoundError();

  const storedHash =
    typeof existing.data.manage_token_hash === "string"
      ? existing.data.manage_token_hash
      : null;
  if (!verifyManageToken(manageToken, storedHash)) {
    throw new UnauthorizedReportError();
  }

  const updateFields: Record<string, unknown> = {};
  if (patch.title !== undefined) updateFields.title = patch.title;
  if (patch.isPublic !== undefined) updateFields.is_public = patch.isPublic;

  const reportId = String(existing.data.id);
  const updated = await client
    .from("reports")
    .update(updateFields)
    .eq("id", reportId)
    .eq("manage_token_hash", storedHash)
    .select(OWNER_REPORT_COLUMNS)
    .maybeSingle();

  if (updated.error) {
    throw new DatabaseUnavailableError("Unable to update report.");
  }
  if (!updated.data) throw new ReportNotFoundError();

  const workloadsLookup = await client
    .from("workloads")
    .select(OWNER_WORKLOAD_COLUMNS)
    .eq("report_id", reportId)
    .order("sort_order", { ascending: true });

  if (workloadsLookup.error || !workloadsLookup.data) {
    throw new DatabaseUnavailableError("Unable to load updated report.");
  }

  return toOwnerReportDto(updated.data, workloadsLookup.data);
}

/** Owner-only delete enforced inside repository via timingSafeEqual + atomic WHERE filter. */
export async function deleteReportAsOwner(
  client: ReportsDbClient,
  publicId: string,
  manageToken: string | null | undefined,
): Promise<void> {
  if (!isValidPublicId(publicId)) throw new ReportNotFoundError();

  const existing = await client
    .from("reports")
    .select("id, manage_token_hash")
    .eq("public_id", publicId)
    .maybeSingle();

  if (existing.error) {
    throw new DatabaseUnavailableError("Unable to verify report ownership.");
  }
  if (!existing.data) throw new ReportNotFoundError();

  const storedHash =
    typeof existing.data.manage_token_hash === "string"
      ? existing.data.manage_token_hash
      : null;
  if (!verifyManageToken(manageToken, storedHash)) {
    throw new UnauthorizedReportError();
  }

  const reportId = String(existing.data.id);
  const deleted = await client
    .from("reports")
    .delete()
    .eq("id", reportId)
    .eq("manage_token_hash", storedHash)
    .select("public_id")
    .maybeSingle();

  if (deleted.error) {
    throw new DatabaseUnavailableError("Unable to delete report.");
  }
  if (!deleted.data) throw new ReportNotFoundError();
}
