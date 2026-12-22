import { describe, expect, it } from "vitest";
import { calculateReport } from "@/lib/cost-engine";
import { generateReportJson } from "@/lib/export/json";
import {
  generateReportMarkdown,
  generateReportSummaryText,
} from "@/lib/export/markdown";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import {
  portfolioReportToExportData,
  publicReportToExportData,
} from "@/lib/export/types";
import {
  buildOgPayload,
  buildShareMetadata,
  resolvePublicReportState,
} from "@/lib/reports/share-view";
import type { PublicReportDto } from "@/lib/reports/types";
import type { ReportsDbClient } from "@/lib/db/reports-repo";

const SITE_URL = "https://tokenpilot.example";
const PUBLIC_ID = "AbCdEfGhIjKlMnOpQrStUv";

const WORKLOAD_INPUT = {
  id: "w-1",
  workloadName: "Support | Chat",
  provider: "anthropic" as const,
  model: "anthropic/claude-sonnet-5.5",
  monthlyRequests: 50_000,
  avgInputTokensPerRequest: 1500,
  avgOutputTokensPerRequest: 500,
  maxInputTokensPerRequest: 8000,
  taskCategory: "chat" as const,
  qualityRequirement: "good enough is fine" as const,
  repeatedPrefixPercentage: 50,
  batchEligiblePercentage: 0,
  latencySensitive: true,
  privateNotes: "TOP-SECRET-INTERNAL-NOTE",
};

function makeSamplePublicReport(): PublicReportDto {
  const calc = calculateReport([WORKLOAD_INPUT], MODEL_CATALOG);
  return {
    publicId: PUBLIC_ID,
    title: "Q1 LLM Optimization Report",
    currency: "USD",
    isPublic: true,
    canManage: false,
    baselineMonthlyCostUsd: calc.totals.baselineMonthlyCostUsd,
    optimizedMonthlyCostUsd: calc.totals.optimizedMonthlyCostUsd,
    monthlySavingsUsd: calc.totals.monthlySavingsUsd,
    annualSavingsUsd: calc.totals.annualSavingsUsd,
    savingsPercentage: calc.totals.savingsPercentage,
    committedDiscountPct: calc.totals.committedDiscountPct,
    committedScenarioMonthlyCostUsd: calc.totals.committedScenarioMonthlyCostUsd,
    committedScenarioAdditionalSavingsUsd:
      calc.totals.committedScenarioAdditionalSavingsUsd,
    savingsTier: calc.savingsTier,
    hasUnverifiedModels: calc.hasUnverifiedModels,
    pricingVersion: "2026-12-21-v4",
    summaryBreakdown: {
      leverContributions: calc.leverContributions,
      spendByWorkload: calc.spendByWorkload,
      spendByProvider: calc.spendByProvider,
      spendByModel: calc.spendByModel,
      topRecommendations: calc.topRecommendations,
      disclaimers: calc.disclaimers,
      unqualifiedRecommendationCount: calc.unqualifiedRecommendationCount,
      pricedWorkloadCount: calc.pricedWorkloadCount,
      unpricedWorkloadCount: calc.unpricedWorkloadCount,
      pricingLastVerifiedDate: "2026-12-21",
    },
    workloads: [
      {
        sortOrder: 0,
        workloadName: WORKLOAD_INPUT.workloadName,
        provider: WORKLOAD_INPUT.provider,
        model: WORKLOAD_INPUT.model,
        monthlyRequests: WORKLOAD_INPUT.monthlyRequests,
        avgInputTokensPerRequest: WORKLOAD_INPUT.avgInputTokensPerRequest,
        avgOutputTokensPerRequest: WORKLOAD_INPUT.avgOutputTokensPerRequest,
        taskCategory: WORKLOAD_INPUT.taskCategory,
        qualityRequirement: WORKLOAD_INPUT.qualityRequirement,
        repeatedPrefixPercentage: WORKLOAD_INPUT.repeatedPrefixPercentage,
        batchEligiblePercentage: WORKLOAD_INPUT.batchEligiblePercentage,
        latencySensitive: WORKLOAD_INPUT.latencySensitive,
        lineResult: calc.lines[0]!,
      },
    ],
    createdAt: "2026-12-22T06:00:00.000Z",
  };
}

function makeFakeDb(options: {
  reportRow?: Record<string, unknown> | null;
  workloadRows?: Record<string, unknown>[];
  error?: boolean;
}): ReportsDbClient {
  return {
    async rpc() {
      return { data: null, error: { message: "unused" } };
    },
    from(table) {
      return {
        select() {
          const filters: Array<{ col: string; val: unknown }> = [];
          const builder = {
            eq(col: string, val: unknown) {
              filters.push({ col, val });
              return builder;
            },
            async maybeSingle() {
              if (options.error) {
                return { data: null, error: { message: "db password=secret" } };
              }
              if (table !== "reports" || !options.reportRow) {
                return { data: null, error: null };
              }
              const matches = filters.every((f) => options.reportRow![f.col] === f.val);
              return { data: matches ? options.reportRow : null, error: null };
            },
            async order() {
              if (options.error) {
                return { data: null, error: { message: "db password=secret" } };
              }
              return { data: options.workloadRows ?? [], error: null };
            },
          };
          return builder;
        },
        insert() {
          throw new Error("unexpected insert");
        },
        update() {
          throw new Error("unexpected update");
        },
        delete() {
          throw new Error("unexpected delete");
        },
      };
    },
  };
}

describe("share-view resolution, metadata, and OG payload", () => {
  it("resolves invalid IDs, private reports, and missing reports to identical not_found state", async () => {
    const privateDb = makeFakeDb({
      reportRow: {
        id: "uuid-secret",
        public_id: PUBLIC_ID,
        is_public: false,
        title: "Secret Private Report",
        manage_token_hash: "a".repeat(64),
      },
    });
    expect(await resolvePublicReportState("bad!", { dbClient: privateDb })).toEqual({
      kind: "not_found",
    });
    expect(await resolvePublicReportState(PUBLIC_ID, { dbClient: privateDb })).toEqual({
      kind: "not_found",
    });
    expect(
      await resolvePublicReportState(PUBLIC_ID, {
        dbClient: makeFakeDb({ reportRow: null }),
      }),
    ).toEqual({ kind: "not_found" });
  });

  it("returns database_unavailable cleanly when unconfigured or DB errors occur", async () => {
    expect(await resolvePublicReportState(PUBLIC_ID, { dbClient: null })).toEqual({
      kind: "database_unavailable",
    });
    expect(
      await resolvePublicReportState(PUBLIC_ID, {
        dbClient: makeFakeDb({ error: true }),
      }),
    ).toEqual({ kind: "database_unavailable" });
  });

  it("strips poisoned PII/internal columns when resolving a public report", async () => {
    const sample = makeSamplePublicReport();
    const db = makeFakeDb({
      reportRow: {
        id: "internal-uuid-999",
        manage_token_hash: "f".repeat(64),
        email: "founder@secret.co",
        company: "Secret Inc",
        role: "CEO",
        public_id: PUBLIC_ID,
        title: sample.title,
        currency: "USD",
        is_public: true,
        baseline_monthly_cost: sample.baselineMonthlyCostUsd,
        optimized_monthly_cost: sample.optimizedMonthlyCostUsd,
        monthly_savings: sample.monthlySavingsUsd,
        annual_savings: sample.annualSavingsUsd,
        savings_percentage: sample.savingsPercentage,
        committed_discount_pct: sample.committedDiscountPct,
        committed_scenario_monthly_cost: sample.committedScenarioMonthlyCostUsd,
        committed_scenario_savings: sample.committedScenarioAdditionalSavingsUsd,
        savings_tier: sample.savingsTier,
        summary_breakdown: sample.summaryBreakdown,
        pricing_version: sample.pricingVersion,
        has_unverified_models: sample.hasUnverifiedModels,
        created_at: sample.createdAt,
      },
      workloadRows: [
        {
          sort_order: 0,
          workload_name: WORKLOAD_INPUT.workloadName,
          provider: WORKLOAD_INPUT.provider,
          model: WORKLOAD_INPUT.model,
          monthly_requests: WORKLOAD_INPUT.monthlyRequests,
          input_tokens_per_request: WORKLOAD_INPUT.avgInputTokensPerRequest,
          output_tokens_per_request: WORKLOAD_INPUT.avgOutputTokensPerRequest,
          task_category: WORKLOAD_INPUT.taskCategory,
          quality_requirement: WORKLOAD_INPUT.qualityRequirement,
          repeated_prefix_percentage: WORKLOAD_INPUT.repeatedPrefixPercentage,
          batch_eligible_percentage: WORKLOAD_INPUT.batchEligiblePercentage,
          latency_sensitive: WORKLOAD_INPUT.latencySensitive,
          private_notes: "TOP-SECRET-INTERNAL-NOTE",
          line_result: sample.workloads[0]!.lineResult,
        },
      ],
    });

    const state = await resolvePublicReportState(PUBLIC_ID, { dbClient: db });
    expect(state.kind).toBe("public");
    const serialized = JSON.stringify(state);
    expect(serialized).not.toContain("TOP-SECRET-INTERNAL-NOTE");
    expect(serialized).not.toContain("internal-uuid-999");
    expect(serialized).not.toContain("founder@secret.co");
    expect(serialized).not.toContain("Secret Inc");
    expect(serialized).not.toContain("manage_token_hash");
  });

  it("builds strict noindex metadata using configured NEXT_PUBLIC_SITE_URL and generic fallbacks", () => {
    const sample = makeSamplePublicReport();
    const pubMeta = buildShareMetadata(
      { kind: "public", report: sample },
      PUBLIC_ID,
      SITE_URL,
    );
    expect(pubMeta.robots).toEqual({ index: false, follow: false, nocache: true });
    expect(pubMeta.openGraph?.url).toBe(`${SITE_URL}/r/${PUBLIC_ID}`);
    expect(pubMeta.twitter).toMatchObject({ card: "summary_large_image" });
    expect(JSON.stringify(pubMeta)).toContain(`${SITE_URL}/r/${PUBLIC_ID}/opengraph-image`);

    const hiddenMeta = buildShareMetadata({ kind: "not_found" }, PUBLIC_ID, SITE_URL);
    expect(hiddenMeta.robots).toEqual({ index: false, follow: false, nocache: true });
    expect(hiddenMeta.title).toBe("Report Unavailable");
    expect(JSON.stringify(hiddenMeta)).not.toContain(PUBLIC_ID);
    expect(JSON.stringify(hiddenMeta)).not.toContain("Q1 LLM");
  });

  it("builds sanitized OG payloads for public reports and empty payloads for private/missing", () => {
    const sample = makeSamplePublicReport();
    const pubOg = buildOgPayload({ kind: "public", report: sample });
    expect(pubOg.isPublic).toBe(true);
    if (pubOg.isPublic) {
      expect(pubOg.title).toBe("Q1 LLM Optimization Report");
      expect(pubOg.pricingVersion).toBe("2026-12-21-v4");
      expect(pubOg.monthlySavings).toMatch(/^\$/);
    }

    expect(buildOgPayload({ kind: "not_found" })).toEqual({ isPublic: false });
    expect(buildOgPayload({ kind: "database_unavailable" })).toEqual({
      isPublic: false,
    });
  });
});

describe("deterministic Markdown, JSON, and copy-summary exports", () => {
  it("escapes Markdown cells, preserves conservation equation, and strips private notes/PII", () => {
    const calc = calculateReport([WORKLOAD_INPUT], MODEL_CATALOG);
    const data = portfolioReportToExportData(
      calc,
      [WORKLOAD_INPUT],
      "Export Audit",
    );

    const poisoned = {
      ...data,
      privateNotes: "LEAK-SHOULD-NOT-APPEAR",
      manage_token_hash: "deadbeef".repeat(8),
      email: "user@secret.co",
    } as typeof data;

    const md = generateReportMarkdown(poisoned);
    expect(md).toContain("Support \\| Chat");
    expect(md).toContain("Conservation equation");
    expect(md).toContain("2026-12-21-v4");
    expect(md).not.toContain("TOP-SECRET-INTERNAL-NOTE");
    expect(md).not.toContain("LEAK-SHOULD-NOT-APPEAR");
    expect(md).not.toContain("deadbeef");

    const jsonText = generateReportJson(poisoned);
    const parsed = JSON.parse(jsonText);
    expect(parsed.schemaVersion).toBe("1.0");
    expect(parsed.currency).toBe("USD");
    expect(jsonText).not.toContain("TOP-SECRET-INTERNAL-NOTE");
    expect(jsonText).not.toContain("LEAK-SHOULD-NOT-APPEAR");
    expect(jsonText).not.toContain("deadbeef");
    expect(jsonText).not.toContain("user@secret.co");

    const summary = generateReportSummaryText(data);
    expect(summary).toContain("Conservation:");
    expect(summary).toContain("not an invoice or guarantee");

    const publicExport = publicReportToExportData(makeSamplePublicReport());
    expect(generateReportJson(publicExport)).not.toContain("manage_token_hash");
  });
});
