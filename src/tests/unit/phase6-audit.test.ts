import { describe, expect, it } from "vitest";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { calculateReport, type WorkloadInput } from "@/lib/cost-engine";
import { calculateWorkloadLine } from "@/lib/cost-engine/pipeline";
import { evaluatePromptCaching } from "@/lib/cost-engine/levers";
import { computeMonthlyTokens } from "@/lib/cost-engine/baseline";
import { CalcDecimal } from "@/lib/cost-engine/decimal";
import { findModelEntry, hasUsablePricing } from "@/lib/pricing/lookup";
import type { ModelPricingEntry, TaskCategory } from "@/lib/pricing/types";

const ALL_TASKS: TaskCategory[] = [
  "chat",
  "classification/extraction",
  "summarisation",
  "code generation",
  "RAG/Q&A",
  "agentic/multi-step",
];

function makeWorkload(
  modelEntry: ModelPricingEntry,
  overrides: Partial<WorkloadInput> = {},
): WorkloadInput {
  return {
    id: `audit-${modelEntry.id}`,
    workloadName: `Audit ${modelEntry.modelName}`,
    provider: modelEntry.provider,
    model: modelEntry.id,
    monthlyRequests: 50_000,
    avgInputTokensPerRequest: 6_000, // 300M input tokens
    avgOutputTokensPerRequest: 500, // 25M output tokens
    taskCategory: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixPercentage: 80, // 4,800 tokens >= 4,096 Gemini floor
    batchEligiblePercentage: 100,
    latencySensitive: false,
    ...overrides,
  };
}

describe("Phase 6 Real-Registry Integration & Integrity Audit", () => {
  it("validates all 18 production registry entries have unique IDs, exact apiModelId, positive USD pricing, and HTTPS provenance", () => {
    expect(MODEL_CATALOG).toHaveLength(18);
    const ids = new Set<string>();

    for (const model of MODEL_CATALOG) {
      expect(ids.has(model.id)).toBe(false);
      ids.add(model.id);

      expect(model.apiModelId.trim().length).toBeGreaterThan(0);
      expect(hasUsablePricing(model)).toBe(true);
      expect(model.currency).toBe("USD");
      expect(Number(model.inputPricePer1M)).toBeGreaterThan(0);
      expect(Number(model.outputPricePer1M)).toBeGreaterThan(0);
      expect(model.pricingSourceUrl).toMatch(/^https:\/\//);
      expect(model.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(findModelEntry(MODEL_CATALOG, model.provider, model.id)?.id).toBe(model.id);
    }
  });

  it("holds the conservation invariant, 0..100% savings bounds, and Meterline isolation across EVERY real model × task", () => {
    for (const model of MODEL_CATALOG) {
      for (const task of ALL_TASKS) {
        const line = calculateWorkloadLine(
          makeWorkload(model, { taskCategory: task }),
          MODEL_CATALOG,
          { committedDiscountPct: 20 },
        );

        expect(line.status).toBe("calculated");
        const base = new CalcDecimal(line.baselineMonthlyCostUsd);
        const opt = new CalcDecimal(line.optimizedMonthlyCostUsd);
        const savings = new CalcDecimal(line.monthlySavingsUsd);
        const pct = new CalcDecimal(line.savingsPercentage);

        expect(savings.greaterThanOrEqualTo(0)).toBe(true);
        expect(opt.greaterThanOrEqualTo(0)).toBe(true);
        expect(opt.lessThanOrEqualTo(base)).toBe(true);
        expect(pct.greaterThanOrEqualTo(0)).toBe(true);
        expect(pct.lessThanOrEqualTo(100)).toBe(true);

        // Conservation invariant: baseline - (model + cache + batch) === optimized
        const recon = base
          .minus(line.pipeline.modelStepSavingsUsd)
          .minus(line.pipeline.cacheStepSavingsUsd)
          .minus(line.pipeline.batchStepSavingsUsd);
        expect(recon.toFixed(4)).toBe(line.optimizedMonthlyCostUsd);

        // Meterline illustrative 20% stays strictly separate on top of optimized
        const expectedCommit = opt.times("0.80");
        expect(
          new CalcDecimal(line.committedCapacity.monthlyCostUsd)
            .minus(expectedCommit)
            .abs()
            .lessThanOrEqualTo("0.0002"),
        ).toBe(true);
        expect(line.committedCapacity.disclaimer).toContain("Illustrative");
      }
    }
  });

  it("matches hand-calculated baseline, cache write/read, and batch math on Anthropic Opus 5.5 (verified stacking)", () => {
    const opus = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-opus-5.5")!;
    // Restrict registry to Opus only to isolate its exact provider compatibility math
    const line = calculateWorkloadLine(
      makeWorkload(opus, {
        monthlyRequests: 10_000,
        avgInputTokensPerRequest: 10_000, // 100M input -> $400.00 at $4/1M
        avgOutputTokensPerRequest: 1_000, // 10M output -> $200.00 at $20/1M
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 80, // 80M prefix tokens; 20M uncached
        batchEligiblePercentage: 100,
        latencySensitive: false,
      }),
      [opus],
      { cacheWriteFraction: 0.05 }, // 4M write @ $5.00 = $20; 76M read @ $0.20 = $15.20
    );

    // Independent hand calculation:
    // Baseline: 100 * $4 + 10 * $20 = $600.00
    // Cache after: 20 * $4 ($80) + 4 * $5 ($20) + 76 * $0.20 ($15.20) = $115.20
    // Cache savings: $400.00 - $115.20 = $284.80
    // Conservative residual batch (50% off uncached 20M in [$80] + 10M out [$200] = $280 * 0.50): $140.00
    // Total optimized: $600 - $284.80 - $140.00 = $175.20
    expect(line.baselineMonthlyCostUsd).toBe("600.0000");
    expect(line.pipeline.cacheBatchCompatibility).toBe("stacked_verified");
    expect(line.pipeline.cacheStepSavingsUsd).toBe("284.8000");
    expect(line.pipeline.batchStepSavingsUsd).toBe("140.0000");
    expect(line.monthlySavingsUsd).toBe("424.8000");
    expect(line.optimizedMonthlyCostUsd).toBe("175.2000");
  });

  it("enforces Groq explicit non-stacking (stackableWithPromptCaching: false)", () => {
    const gptOss120b = MODEL_CATALOG.find((m) => m.id === "groq/gpt-oss-120b")!;
    const line = calculateWorkloadLine(
      makeWorkload(gptOss120b, {
        monthlyRequests: 10_000,
        avgInputTokensPerRequest: 10_000,
        avgOutputTokensPerRequest: 1_000,
        repeatedPrefixPercentage: 80,
        batchEligiblePercentage: 100,
        latencySensitive: false,
      }),
      [gptOss120b],
    );

    expect(line.pipeline.cacheBatchCompatibility).toBe("not_stacked_unsupported");
    // Only one of cache or batch may be non-zero
    expect(
      Number(line.pipeline.cacheStepSavingsUsd) > 0 &&
        Number(line.pipeline.batchStepSavingsUsd) > 0,
    ).toBe(false);
    // Batch (50% off entire $21 = $10.50) beats cache ($5.70) → picks batch only!
    expect(line.pipeline.cacheStepSavingsUsd).toBe("0.0000");
    expect(line.pipeline.batchStepSavingsUsd).toBe("10.5000");
  });

  it("marks OpenAI cache+batch stacking unverified and uses exact 30-min write prices", () => {
    const astra = MODEL_CATALOG.find((m) => m.id === "openai/gpt-6.2-astra")!;
    expect(astra.promptCaching?.writePricePer1M).toBe("10.00");

    const line = calculateWorkloadLine(
      makeWorkload(astra, {
        monthlyRequests: 10_000,
        avgInputTokensPerRequest: 10_000, // 100M in -> $800
        avgOutputTokensPerRequest: 1_000, // 10M out -> $400
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 80,
        batchEligiblePercentage: 100,
        latencySensitive: false,
      }),
      [astra],
      { cacheWriteFraction: 0.05 },
    );

    // Baseline: $800 + $400 = $1,200
    // Cache savings: $800 - (20*$8 + 4*$10 + 76*$0.40) = $800 - $230.40 = $569.60
    // Batch standalone (50% off $1,200) = $600.00 > $569.60 → picks batch only!
    expect(line.baselineMonthlyCostUsd).toBe("1200.0000");
    expect(line.pipeline.cacheBatchCompatibility).toBe("not_stacked_unverified");
    expect(line.pipeline.cacheStepSavingsUsd).toBe("0.0000");
    expect(line.pipeline.batchStepSavingsUsd).toBe("600.0000");
  });

  it("validates Gemini 4,096-token cache floor, Mistral no-cache small models, and DeepSeek no Batch API", () => {
    const geminiCarbon = MODEL_CATALOG.find((m) => m.id === "google/gemini-4-carbon")!;
    const belowFloor = evaluatePromptCaching(
      geminiCarbon,
      computeMonthlyTokens(10_000, 4_000, 500),
      4_000,
      50, // 2,000 prefix < 4,096 minimum!
    );
    expect(belowFloor.applicable).toBe(false);
    expect(belowFloor.savings.toFixed(4)).toBe("0.0000");

    const mistralSmall = MODEL_CATALOG.find((m) => m.id === "mistral/mistral-small-4")!;
    expect(mistralSmall.promptCaching).toBeNull();
    const mistralLine = calculateWorkloadLine(
      makeWorkload(mistralSmall, { repeatedPrefixPercentage: 90, batchEligiblePercentage: 0 }),
      [mistralSmall],
    );
    expect(mistralLine.pipeline.cacheStepSavingsUsd).toBe("0.0000");

    const deepseekPro = MODEL_CATALOG.find((m) => m.id === "deepseek/deepseek-v4-pro-peak")!;
    expect(deepseekPro.batchPricing).toBeNull();
    const dsLine = calculateWorkloadLine(
      makeWorkload(deepseekPro, {
        repeatedPrefixPercentage: 80,
        batchEligiblePercentage: 100,
        latencySensitive: false,
      }),
      [deepseekPro],
    );
    expect(dsLine.pipeline.batchStepSavingsUsd).toBe("0.0000");
    expect(Number(dsLine.pipeline.cacheStepSavingsUsd)).toBeGreaterThan(0);
  });

  it("honors explicit user-supplied custom USD overrides and flags them unverified", () => {
    const astra = MODEL_CATALOG.find((m) => m.id === "openai/gpt-6.2-astra")!;
    const report = calculateReport(
      [
        makeWorkload(astra, {
          monthlyRequests: 1_000,
          avgInputTokensPerRequest: 1_000, // 1M in
          avgOutputTokensPerRequest: 1_000, // 1M out
          customInputPricePer1M: "5.00",
          customOutputPricePer1M: "10.00",
          repeatedPrefixPercentage: 0,
          batchEligiblePercentage: 0,
        }),
      ],
      [astra],
    );

    expect(report.hasUnverifiedModels).toBe(true);
    expect(report.lines[0]?.pricingSource).toBe("user_provided");
    expect(report.lines[0]?.baselineMonthlyCostUsd).toBe("15.0000");
  });

  it("rejects invalid routing/option configs and handles malformed registry records safely", () => {
    const astra = MODEL_CATALOG.find((m) => m.id === "openai/gpt-6.2-astra")!;

    expect(() =>
      calculateWorkloadLine(makeWorkload(astra), [astra], {
        routingSplitOverrides: { chat: 1.5 },
      }),
    ).toThrow(RangeError);

    expect(() =>
      calculateWorkloadLine(makeWorkload(astra), [astra], {
        committedDiscountPct: -5,
      }),
    ).toThrow(RangeError);

    expect(() =>
      calculateWorkloadLine(makeWorkload(astra), [astra], {
        cacheWriteFraction: Number.NaN,
      }),
    ).toThrow(RangeError);

    // Malformed registry entry with negative/non-numeric price string MUST be treated unavailable (never $0)
    const malformed: ModelPricingEntry = {
      ...astra,
      id: "broken/malformed",
      inputPricePer1M: "-5.00",
      outputPricePer1M: "not-a-number",
    };
    const malformedLine = calculateWorkloadLine(
      makeWorkload(malformed, { provider: "custom", model: "broken/malformed" }),
      [malformed],
    );
    expect(malformedLine.status).toBe("pricing_unavailable");
    expect(malformedLine.pricingSource).toBe("unavailable");
  });

  it("does not mutate historical snapshot calculations when a registry copy changes later", () => {
    const snapshotV1: ModelPricingEntry[] = MODEL_CATALOG.map((m) => ({ ...m }));
    const astra = snapshotV1.find((m) => m.id === "openai/gpt-6.2-astra")!;
    const workload = makeWorkload(astra, {
      monthlyRequests: 10_000,
      avgInputTokensPerRequest: 1_000,
      avgOutputTokensPerRequest: 1_000,
      repeatedPrefixPercentage: 0,
      batchEligiblePercentage: 0,
    });

    const before = calculateReport([workload], [astra]);

    // Mutate a separate later registry clone (simulating a future price hike)
    const snapshotV2: ModelPricingEntry[] = [
      { ...astra, inputPricePer1M: "16.00", outputPricePer1M: "80.00" },
    ];
    const after = calculateReport([workload], snapshotV2);

    expect(before.totals.baselineMonthlyCostUsd).toBe("480.0000");
    expect(after.totals.baselineMonthlyCostUsd).toBe("960.0000");
    // Original report object remains completely unchanged
    expect(before.totals.baselineMonthlyCostUsd).toBe("480.0000");
  });
});
