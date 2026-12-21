import { describe, expect, it } from "vitest";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { getDeepSeekPricingWindow } from "@/lib/pricing/deepseek-schedule";
import { calculateReport, type WorkloadInput } from "@/lib/cost-engine";
import { calculateWorkloadLine } from "@/lib/cost-engine/pipeline";
import { workloadLineSchema } from "@/lib/validation/workload";

const makeBase = (overrides: Partial<WorkloadInput> = {}): WorkloadInput => ({
  id: "cond-1",
  workloadName: "Conditional Pricing Test",
  provider: "openai",
  model: "openai/gpt-6.2-astra",
  monthlyRequests: 1_000,
  avgInputTokensPerRequest: 10_000,
  avgOutputTokensPerRequest: 1_000,
  taskCategory: "chat",
  qualityRequirement: "must stay frontier",
  repeatedPrefixPercentage: 0,
  batchEligiblePercentage: 0,
  latencySensitive: true,
  ...overrides,
});

describe("Phase 6 Conditional Pricing, Per-Request Distribution & Schedule Guards", () => {
  it("does NOT treat avg <= 272K as proof of short-context eligibility when maxInputTokensPerRequest is omitted", () => {
    const astra = MODEL_CATALOG.find((m) => m.id === "openai/gpt-6.2-astra")!;

    const missingMax = calculateWorkloadLine(
      makeBase({ avgInputTokensPerRequest: 50_000 }),
      [astra],
    );
    expect(missingMax.recommendationQualified).toBe(false);
    expect(
      missingMax.conditionalWarnings.some((w) =>
        w.includes("maximum input tokens not provided"),
      ),
    ).toBe(true);

    const provenShort = calculateWorkloadLine(
      makeBase({
        avgInputTokensPerRequest: 50_000,
        maxInputTokensPerRequest: 272_000,
      }),
      [astra],
    );
    expect(provenShort.recommendationQualified).toBe(true);
    expect(provenShort.conditionalWarnings).toHaveLength(0);
    // 1,000 * 50K = 50M in @ $8 = $400; 1,000 * 1K = 1M out @ $40 = $40 -> $440.00
    expect(provenShort.baselineMonthlyCostUsd).toBe("440.0000");
  });

  it("applies OpenAI long-context pricing when avg is below 272K but individual requests exceed 272K", () => {
    const astra = MODEL_CATALOG.find((m) => m.id === "openai/gpt-6.2-astra")!;
    const opus = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-opus-5.5")!;

    // Case 1: avg=50K, max=300K, NO share -> conservative 2x input / 1.5x output applied to 100%
    // Base short would be $400 in + $40 out = $440.
    // Conservative long = $800 in + $60 out = $860.
    const conservative = calculateWorkloadLine(
      makeBase({
        avgInputTokensPerRequest: 50_000,
        maxInputTokensPerRequest: 300_000,
      }),
      [astra],
    );
    expect(conservative.baselineMonthlyCostUsd).toBe("860.0000");
    expect(conservative.recommendationQualified).toBe(false);
    expect(conservative.conditionalWarnings.some((w) => w.includes("272,000"))).toBe(true);

    // Case 2: avg=50K, max=300K, explicit 10% share exceeding 272K
    // Effective in factor = 0.9 + 0.1*2 = 1.1 -> $400 * 1.1 = $440
    // Effective out factor = 0.9 + 0.1*1.5 = 1.05 -> $40 * 1.05 = $42
    // Total = $482.00
    const blended = calculateWorkloadLine(
      makeBase({
        avgInputTokensPerRequest: 50_000,
        maxInputTokensPerRequest: 300_000,
        longContextRequestSharePct: 10,
      }),
      [astra],
    );
    expect(blended.baselineMonthlyCostUsd).toBe("482.0000");
    expect(blended.recommendationQualified).toBe(false);

    // Must exclude short-context OpenAI tier from automatic downgrade when max > 272K
    const downgradeCheck = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-opus-5.5",
        avgInputTokensPerRequest: 50_000,
        maxInputTokensPerRequest: 300_000,
        qualityRequirement: "cheapest that works",
      }),
      [opus, astra],
    );
    expect(downgradeCheck.topModelOptions.some((o) => o.modelId === astra.id)).toBe(false);
  });

  it("applies Haiku 5.5 long-context 5x rate when avg <= 100K but max > 100K and excludes from downgrade", () => {
    const haiku = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-haiku-5.5")!;
    const opus = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-opus-5.5")!;

    const provenShort = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-haiku-5.5",
        avgInputTokensPerRequest: 40_000,
        maxInputTokensPerRequest: 100_000,
        qualityRequirement: "cheapest that works",
      }),
      [haiku],
    );
    // 40M in @ $0.10 = $4.00; 1M out @ $0.50 = $0.50 -> $4.50
    expect(provenShort.recommendationQualified).toBe(true);
    expect(provenShort.baselineMonthlyCostUsd).toBe("4.5000");

    // avg=40K, max=150K, NO share -> conservative 5x ($0.50/$2.50): $20.00 + $2.50 = $22.50
    const conservative = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-haiku-5.5",
        avgInputTokensPerRequest: 40_000,
        maxInputTokensPerRequest: 150_000,
        qualityRequirement: "cheapest that works",
      }),
      [haiku],
    );
    expect(conservative.baselineMonthlyCostUsd).toBe("22.5000");
    expect(conservative.recommendationQualified).toBe(false);

    // avg=40K, max=150K, explicit 20% share -> factor = 0.8 + 0.2*5 = 1.8 -> $4.50 * 1.8 = $8.10
    const blended = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-haiku-5.5",
        avgInputTokensPerRequest: 40_000,
        maxInputTokensPerRequest: 150_000,
        longContextRequestSharePct: 20,
        qualityRequirement: "cheapest that works",
      }),
      [haiku],
    );
    expect(blended.baselineMonthlyCostUsd).toBe("8.1000");

    // Opus at avg=40K, max=150K must NOT recommend Haiku's <=100K price tier
    const opusMixed = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-opus-5.5",
        avgInputTokensPerRequest: 40_000,
        maxInputTokensPerRequest: 150_000,
        qualityRequirement: "cheapest that works",
      }),
      [opus, haiku],
    );
    expect(opusMixed.topModelOptions.some((o) => o.modelId === haiku.id)).toBe(false);
  });

  it("validates maxInputTokensPerRequest >= avgInputTokensPerRequest in Zod schema", () => {
    const res = workloadLineSchema.safeParse({
      id: "w-bad",
      workloadName: "Invalid Max",
      provider: "openai",
      model: "openai/gpt-6.2-astra",
      monthlyRequests: 100,
      avgInputTokensPerRequest: 50_000,
      avgOutputTokensPerRequest: 1_000,
      maxInputTokensPerRequest: 10_000, // less than avg!
      taskCategory: "chat",
      qualityRequirement: "must stay frontier",
      repeatedPrefixPercentage: 0,
      batchEligiblePercentage: 0,
      latencySensitive: true,
    });
    expect(res.success).toBe(false);
  });

  it("qualifies Gemini recommendations only when unmodeled cache storage fees are not triggered", () => {
    const carbon = MODEL_CATALOG.find((m) => m.id === "google/gemini-4-carbon")!;

    const noCache = calculateWorkloadLine(
      makeBase({
        provider: "google",
        model: "google/gemini-4-carbon",
        avgInputTokensPerRequest: 10_000,
        repeatedPrefixPercentage: 0,
      }),
      [carbon],
    );
    expect(noCache.recommendationQualified).toBe(true);

    const withCache = calculateWorkloadLine(
      makeBase({
        provider: "google",
        model: "google/gemini-4-carbon",
        avgInputTokensPerRequest: 10_000,
        repeatedPrefixPercentage: 80,
      }),
      [carbon],
    );
    expect(Number(withCache.pipeline.cacheStepSavingsUsd)).toBeGreaterThan(0);
    expect(withCache.recommendationQualified).toBe(false);
    expect(
      withCache.conditionalWarnings.some((w) => w.toLowerCase().includes("storage")),
    ).toBe(true);
  });

  it("keeps missing or invalid/deserialized Mistral regional config strictly 'unconfirmed'", () => {
    const large = MODEL_CATALOG.find((m) => m.id === "mistral/mistral-large-4")!;

    // Missing config -> unconfirmed
    const missing = calculateWorkloadLine(
      makeBase({ provider: "mistral", model: "mistral/mistral-large-4" }),
      [large],
    );
    expect(missing.recommendationQualified).toBe(false);
    expect(missing.conditionalWarnings.some((w) => w.includes("+10%"))).toBe(true);

    // Invalid deserialized values ("false", null, 0, {}) must NEVER be treated as false!
    const invalidConfigs: unknown[] = ["false", null, 0, {}, "global"];
    for (const rawConfig of invalidConfigs) {
      const res = calculateWorkloadLine(
        makeBase({ provider: "mistral", model: "mistral/mistral-large-4" }),
        [large],
        {
          mistralRegionalEndpoint: rawConfig as boolean | "unconfirmed",
        },
      );
      expect(res.recommendationQualified).toBe(false);
      expect(res.conditionalWarnings.some((w) => w.includes("+10%"))).toBe(true);
    }

    // Confirmed regional (+10%) -> unqualified
    const confirmedRegional = calculateWorkloadLine(
      makeBase({ provider: "mistral", model: "mistral/mistral-large-4" }),
      [large],
      { mistralRegionalEndpoint: true },
    );
    expect(confirmedRegional.recommendationQualified).toBe(false);
    expect(
      confirmedRegional.conditionalWarnings.some((w) => w.includes("confirmed applicable")),
    ).toBe(true);

    // Only strict boolean false confirms global endpoint
    const confirmedGlobal = calculateWorkloadLine(
      makeBase({ provider: "mistral", model: "mistral/mistral-large-4" }),
      [large],
      { mistralRegionalEndpoint: false },
    );
    expect(confirmedGlobal.recommendationQualified).toBe(true);
  });

  it("classifies DeepSeek UTC peak/off-peak transitions down to the second", () => {
    expect(getDeepSeekPricingWindow("2026-12-21T00:59:59Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-21T01:00:00Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T03:59:59Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T04:00:00Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-21T05:59:59Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-21T06:00:00Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T09:59:59Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T10:00:00Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-25T09:59:59Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-25T10:00:00Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-26T02:00:00Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-27T07:00:00Z")).toBe("off-peak");
    expect(() => getDeepSeekPricingWindow("not-a-timestamp")).toThrow(RangeError);
  });

  it("never lets a single off-peak timestamp unlock off-peak pricing for recurring, mixed, or unknown workloads", () => {
    const offPeakTs = "2026-12-21T04:00:00Z";

    // No execution pattern, recurring, mixed, unknown -> ALL blocked from off-peak!
    const blockedPatterns = [undefined, "unknown", "recurring", "mixed"] as const;
    for (const pattern of blockedPatterns) {
      const res = calculateWorkloadLine(
        makeBase({
          avgInputTokensPerRequest: 10_000,
          maxInputTokensPerRequest: 10_000,
          qualityRequirement: "must stay frontier",
        }),
        MODEL_CATALOG,
        {
          executionTimestampUtc: offPeakTs,
          workloadExecutionPattern: pattern,
        },
      );
      expect(
        res.topModelOptions.some((o) => o.modelId === "deepseek/deepseek-v4-pro-offpeak"),
      ).toBe(false);

      // Direct baseline selection with non-single-timestamp stays unqualified
      const direct = calculateWorkloadLine(
        makeBase({
          provider: "deepseek",
          model: "deepseek/deepseek-v4-pro-offpeak",
          qualityRequirement: "must stay frontier",
        }),
        MODEL_CATALOG,
        {
          executionTimestampUtc: offPeakTs,
          workloadExecutionPattern: pattern,
        },
      );
      expect(direct.recommendationQualified).toBe(false);
    }

    // Explicit single-timestamp resolving to off-peak IS allowed
    const singleAllowed = calculateWorkloadLine(
      makeBase({
        avgInputTokensPerRequest: 10_000,
        maxInputTokensPerRequest: 10_000,
        qualityRequirement: "must stay frontier",
      }),
      MODEL_CATALOG,
      {
        executionTimestampUtc: offPeakTs,
        workloadExecutionPattern: "single-timestamp",
      },
    );
    expect(
      singleAllowed.topModelOptions.some(
        (o) => o.modelId === "deepseek/deepseek-v4-pro-offpeak",
      ),
    ).toBe(true);

    // Explicit deepseekScheduleMode: "off-peak" confirms entire workload runs off-peak
    const confirmedBaseline = calculateReport(
      [
        makeBase({
          provider: "deepseek",
          model: "deepseek/deepseek-v4-pro-offpeak",
          qualityRequirement: "must stay frontier",
        }),
      ],
      MODEL_CATALOG,
      { deepseekScheduleMode: "off-peak" },
    );
    expect(confirmedBaseline.lines[0]?.recommendationQualified).toBe(true);
  });
});
