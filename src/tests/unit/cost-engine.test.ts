import { describe, expect, it } from "vitest";
import { calculateReport, type WorkloadInput } from "@/lib/cost-engine";
import { calculateWorkloadLine } from "@/lib/cost-engine/pipeline";
import { evaluatePromptCaching } from "@/lib/cost-engine/levers";
import { computeMonthlyTokens } from "@/lib/cost-engine/baseline";
import { CalcDecimal } from "@/lib/cost-engine/decimal";
import { TEST_ONLY_FIXTURE_REGISTRY } from "@/tests/unit/fixtures/mock-registry";

const baseWorkload = (overrides: Partial<WorkloadInput> = {}): WorkloadInput => ({
  id: "w-1",
  workloadName: "Support Chat",
  provider: "openai",
  model: "test/frontier-stackable",
  monthlyRequests: 10_000,
  avgInputTokensPerRequest: 8_000, // 80M input -> $800 at $10/1M
  avgOutputTokensPerRequest: 1_000, // 10M output -> $200 at $20/1M
  taskCategory: "chat",
  qualityRequirement: "good enough is fine",
  repeatedPrefixPercentage: 80,
  batchEligiblePercentage: 50,
  latencySensitive: false,
  ...overrides,
});

describe("Deterministic Cost Engine", () => {
  it("computes exact decimal baseline costs with sub-cent pricing ($0.075/1M)", () => {
    const line = calculateWorkloadLine(
      baseWorkload({
        provider: "google",
        model: "test/small-unverified-stack",
        monthlyRequests: 1_000_000,
        avgInputTokensPerRequest: 1_000, // 1B input -> $75.00
        avgOutputTokensPerRequest: 333, // 333M output -> $99.90
        qualityRequirement: "cheapest that works",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
      }),
      TEST_ONLY_FIXTURE_REGISTRY,
    );

    expect(line.baselineMonthlyCostUsd).toBe("174.9000");
    expect(line.monthlyInputTokens).toBe("1000000000");
    expect(line.monthlyOutputTokens).toBe("333000000");
    expect(line.monthlySavingsUsd).toBe("0.0000");
  });

  it("enforces sequential non-double-counting and matches worked COST_ENGINE.md proof", () => {
    // Only frontier + mid models so downgrade picks mid-stackable ($5/$10 = $500 baseline)
    const twoModelRegistry = TEST_ONLY_FIXTURE_REGISTRY.filter(
      (m) => m.id === "test/frontier-stackable" || m.id === "test/mid-stackable",
    );

    const line = calculateWorkloadLine(
      baseWorkload(),
      twoModelRegistry,
      { cacheWriteFraction: 0, committedDiscountPct: 20 },
    );

    // Worked proof:
    // Baseline: $800 + $200 = $1,000
    // Step 1 Downgrade to mid-stackable: $1,000 -> $500 (saves $500; $400 in + $100 out)
    // Step 2 Cache (80% prefix, 90% read discount, 0 write frac): saves $288 ($80 uncached + $32 cached + $100 out = $212)
    // Step 3 Batch (50% eligible, 50% off on uncached $80 + out $100 ONLY): saves $45 ($167 left)
    // Illustrative 20% committed capacity on $167 = $33.40 -> $133.60
    expect(line.baselineMonthlyCostUsd).toBe("1000.0000");
    expect(line.pipeline.chosenStrategy).toBe("downgrade");
    expect(line.pipeline.modelStepSavingsUsd).toBe("500.0000");
    expect(line.pipeline.cacheStepSavingsUsd).toBe("288.0000");
    expect(line.pipeline.batchStepSavingsUsd).toBe("45.0000");
    expect(line.pipeline.cacheBatchCompatibility).toBe("stacked_verified");
    expect(line.optimizedMonthlyCostUsd).toBe("167.0000");
    expect(line.monthlySavingsUsd).toBe("833.0000");
    expect(line.annualSavingsUsd).toBe("9996.0000");
    expect(line.savingsPercentage).toBe("83.30");
    expect(line.committedCapacity.additionalSavingsUsd).toBe("33.4000");
    expect(line.committedCapacity.monthlyCostUsd).toBe("133.6000");

    // Verify naive sum exceeds 100% while sequential savings stays exact
    const naiveSum = new CalcDecimal(line.standaloneLevers.downgradeSavingsUsd)
      .plus(line.standaloneLevers.cachingSavingsUsd)
      .plus(line.standaloneLevers.batchSavingsUsd);
    expect(naiveSum.greaterThan(1000)).toBe(true);
    expect(new CalcDecimal(line.monthlySavingsUsd).lessThan(naiveSum)).toBe(true);

    // Exact conservation invariant
    const recon = new CalcDecimal(line.baselineMonthlyCostUsd)
      .minus(line.pipeline.modelStepSavingsUsd)
      .minus(line.pipeline.cacheStepSavingsUsd)
      .minus(line.pipeline.batchStepSavingsUsd);
    expect(recon.toFixed(4)).toBe(line.optimizedMonthlyCostUsd);
  });

  it("never downgrades or routes when quality requirement is 'must stay frontier'", () => {
    const line = calculateWorkloadLine(
      baseWorkload({
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
      }),
      TEST_ONLY_FIXTURE_REGISTRY,
    );

    // No cheaper frontier-compatible budget/mid models allowed; only no-stack frontier ($8/$16) qualifies
    expect(line.pipeline.chosenStrategy).not.toBe("routing");
    expect(line.pipeline.routingEasyShare).toBe(0);
    for (const option of line.topModelOptions) {
      expect(option.qualityTier).toBe("frontier");
    }
  });

  it("calculates model routing blend accurately when downgrade is disabled/not cheaper", () => {
    // Make small model eligible via 'cheapest that works' and test standalone routing math directly
    const line = calculateWorkloadLine(
      baseWorkload({
        qualityRequirement: "cheapest that works",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
        taskCategory: "chat", // default 70% easy split
      }),
      TEST_ONLY_FIXTURE_REGISTRY,
    );

    // Standalone routing on frontier ($1000) with 70% on small ($0.075/$0.30 -> 80M*$0.075 + 10M*$0.30 = $6 + $3 = $9)
    // Routed = 0.7 * $9 + 0.3 * $1000 = $6.30 + $300 = $306.30 -> savings = $693.70
    expect(line.standaloneLevers.routingSavingsUsd).toBe("693.7000");
    // Full downgrade to small saves $991.00 which beats routing, so pipeline picks downgrade (mutually exclusive!)
    expect(line.pipeline.chosenStrategy).toBe("downgrade");
    expect(line.pipeline.modelStepSavingsUsd).toBe("991.0000");
  });

  it("enforces cache minimum token threshold and write surcharge economics", () => {
    const model = TEST_ONLY_FIXTURE_REGISTRY.find(
      (m) => m.id === "test/no-stack-model",
    )!;
    const volumes = computeMonthlyTokens(1000, 1000, 200);

    // 50% of 1,000 tokens = 500 < 1,000 minCacheableTokens → $0 savings
    const belowMin = evaluatePromptCaching(model, volumes, 1000, 50, 0.05);
    expect(belowMin.applicable).toBe(false);
    expect(belowMin.savings.toFixed(4)).toBe("0.0000");

    // Extreme write frequency (100% writes at $10 vs $8 base) → clamped to $0 (never negative)
    const highWrite = evaluatePromptCaching(model, volumes, 2000, 100, 1.0);
    expect(highWrite.applicable).toBe(false);
    expect(highWrite.savings.toFixed(4)).toBe("0.0000");

    // Steady-state (5% writes, 95% reads at $0.80) produces positive savings
    const steady = evaluatePromptCaching(model, volumes, 2000, 100, 0.05);
    expect(steady.applicable).toBe(true);
    expect(steady.savings.greaterThan(0)).toBe(true);
  });

  it("skips batch savings when workload is latency-sensitive", () => {
    const line = calculateWorkloadLine(
      baseWorkload({
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 100,
        latencySensitive: true,
      }),
      TEST_ONLY_FIXTURE_REGISTRY.filter((m) => m.id === "test/frontier-stackable"),
    );

    expect(line.standaloneLevers.batchSavingsUsd).toBe("0.0000");
    expect(line.pipeline.batchStepSavingsUsd).toBe("0.0000");
  });

  it("claims $0 stacked savings when stackableWithPromptCaching is false or 'unverified'", () => {
    // 1. Explicit false
    const nonStackLine = calculateWorkloadLine(
      baseWorkload({
        provider: "mistral",
        model: "test/no-stack-model",
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 80,
        batchEligiblePercentage: 100,
        latencySensitive: false,
      }),
      TEST_ONLY_FIXTURE_REGISTRY.filter((m) => m.id === "test/no-stack-model"),
      { cacheWriteFraction: 0.05 },
    );

    expect(nonStackLine.pipeline.cacheBatchCompatibility).toBe("not_stacked_unsupported");
    const nonStackBothActive =
      Number(nonStackLine.pipeline.cacheStepSavingsUsd) > 0 &&
      Number(nonStackLine.pipeline.batchStepSavingsUsd) > 0;
    expect(nonStackBothActive).toBe(false);
    expect(nonStackLine.pipeline.caveats.some((c) => c.includes("not stacked"))).toBe(true);

    // 2. 'unverified'
    const unverifiedLine = calculateWorkloadLine(
      baseWorkload({
        provider: "google",
        model: "test/small-unverified-stack",
        monthlyRequests: 100_000,
        avgInputTokensPerRequest: 4_000,
        avgOutputTokensPerRequest: 500,
        qualityRequirement: "cheapest that works",
        repeatedPrefixPercentage: 80,
        batchEligiblePercentage: 100,
        latencySensitive: false,
      }),
      TEST_ONLY_FIXTURE_REGISTRY.filter((m) => m.id === "test/small-unverified-stack"),
      { cacheWriteFraction: 0.05 },
    );

    expect(unverifiedLine.pipeline.cacheBatchCompatibility).toBe("not_stacked_unverified");
    const unverifiedBothActive =
      Number(unverifiedLine.pipeline.cacheStepSavingsUsd) > 0 &&
      Number(unverifiedLine.pipeline.batchStepSavingsUsd) > 0;
    expect(unverifiedBothActive).toBe(false);
  });

  it("never prices unavailable/unknown models as $0 and flags hasUnverifiedModels", () => {
    const report = calculateReport(
      [
        baseWorkload({
          provider: "deepseek",
          model: "test/unavailable-model",
        }),
      ],
      TEST_ONLY_FIXTURE_REGISTRY,
    );

    expect(report.hasUnverifiedModels).toBe(true);
    expect(report.unpricedWorkloadCount).toBe(1);
    expect(report.pricedWorkloadCount).toBe(0);
    expect(report.lines[0]?.status).toBe("pricing_unavailable");
    expect(report.lines[0]?.pricingSource).toBe("unavailable");
  });

  it("handles zero requests and very large request counts without NaN/Infinity", () => {
    const zeroReport = calculateReport(
      [baseWorkload({ monthlyRequests: 0 })],
      TEST_ONLY_FIXTURE_REGISTRY,
    );
    expect(zeroReport.totals.baselineMonthlyCostUsd).toBe("0.0000");
    expect(zeroReport.totals.savingsPercentage).toBe("0.00");
    expect(zeroReport.savingsTier).toBe("low");

    const hugeLine = calculateWorkloadLine(
      baseWorkload({
        monthlyRequests: 10_000_000_000,
        avgInputTokensPerRequest: 100,
        avgOutputTokensPerRequest: 100,
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
      }),
      TEST_ONLY_FIXTURE_REGISTRY.filter((m) => m.id === "test/frontier-stackable"),
    );
    expect(Number.isFinite(Number(hugeLine.baselineMonthlyCostUsd))).toBe(true);
    expect(hugeLine.baselineMonthlyCostUsd).toBe("30000000.0000");
  });

  it("classifies high (>$1,000), low (<$50), and standard ($50..$1,000) savings tiers accurately", () => {
    const onlyFrontierAndMid = TEST_ONLY_FIXTURE_REGISTRY.filter(
      (m) => m.id === "test/frontier-stackable" || m.id === "test/mid-stackable",
    );

    const highReport = calculateReport(
      [
        baseWorkload({
          monthlyRequests: 30_000, // $3,000 base -> >$1,000 savings
          repeatedPrefixPercentage: 0,
          batchEligiblePercentage: 0,
        }),
      ],
      onlyFrontierAndMid,
    );
    expect(highReport.savingsTier).toBe("high");

    const lowReport = calculateReport(
      [
        baseWorkload({
          monthlyRequests: 500, // $50 base -> $25 savings (<$50)
          repeatedPrefixPercentage: 0,
          batchEligiblePercentage: 0,
        }),
      ],
      onlyFrontierAndMid,
    );
    expect(lowReport.savingsTier).toBe("low");

    const exact50Report = calculateReport(
      [
        baseWorkload({
          monthlyRequests: 1_000, // $100 base -> $50.00 savings (standard!)
          repeatedPrefixPercentage: 0,
          batchEligiblePercentage: 0,
        }),
      ],
      onlyFrontierAndMid,
    );
    expect(exact50Report.totals.monthlySavingsUsd).toBe("50.0000");
    expect(exact50Report.savingsTier).toBe("standard");
  });
});
