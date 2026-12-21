import { describe, expect, it } from "vitest";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { getDeepSeekPricingWindow } from "@/lib/pricing/deepseek-schedule";
import { calculateReport, type WorkloadInput } from "@/lib/cost-engine";
import { calculateWorkloadLine } from "@/lib/cost-engine/pipeline";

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

describe("Phase 6 Conditional Pricing & DeepSeek UTC Schedule Guards", () => {
  it("flags OpenAI long-context boundary strictly above 272,000 input tokens", () => {
    const astra = MODEL_CATALOG.find((m) => m.id === "openai/gpt-6.2-astra")!;

    const atLimit = calculateWorkloadLine(
      makeBase({ avgInputTokensPerRequest: 272_000 }),
      [astra],
    );
    expect(atLimit.recommendationQualified).toBe(true);
    expect(atLimit.conditionalWarnings).toHaveLength(0);

    const overLimit = calculateWorkloadLine(
      makeBase({ avgInputTokensPerRequest: 272_001 }),
      [astra],
    );
    expect(overLimit.recommendationQualified).toBe(false);
    expect(overLimit.conditionalWarnings.some((w) => w.includes("272,000"))).toBe(true);

    // Also excluded from automatic short-context downgrade candidates above 272K
    const opus = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-opus-5.5")!;
    const downgradeCheck = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-opus-5.5",
        avgInputTokensPerRequest: 272_001,
        qualityRequirement: "cheapest that works",
      }),
      [opus, astra],
    );
    expect(downgradeCheck.topModelOptions.some((o) => o.modelId === astra.id)).toBe(false);
  });

  it("flags Anthropic Haiku 5.5 above 100,000 input tokens and excludes short-context rate from downgrade", () => {
    const haiku = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-haiku-5.5")!;
    const opus = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-opus-5.5")!;

    const atLimit = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-haiku-5.5",
        avgInputTokensPerRequest: 100_000,
        qualityRequirement: "cheapest that works",
      }),
      [haiku],
    );
    expect(atLimit.recommendationQualified).toBe(true);

    const overLimit = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-haiku-5.5",
        avgInputTokensPerRequest: 100_001,
        qualityRequirement: "cheapest that works",
      }),
      [haiku],
    );
    expect(overLimit.recommendationQualified).toBe(false);
    expect(overLimit.conditionalWarnings.some((w) => w.includes("100,000"))).toBe(true);

    // Opus at 150K tokens must NOT silently recommend Haiku's <=100K price tier
    const opusOver100k = calculateWorkloadLine(
      makeBase({
        provider: "anthropic",
        model: "anthropic/claude-opus-5.5",
        avgInputTokensPerRequest: 150_000,
        qualityRequirement: "cheapest that works",
      }),
      [opus, haiku],
    );
    expect(opusOver100k.topModelOptions.some((o) => o.modelId === haiku.id)).toBe(false);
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

  it("flags Mistral regional (+10%) endpoint uncertainty unless explicitly confirmed global", () => {
    const large = MODEL_CATALOG.find((m) => m.id === "mistral/mistral-large-4")!;

    const unconfirmed = calculateWorkloadLine(
      makeBase({ provider: "mistral", model: "mistral/mistral-large-4" }),
      [large],
    );
    expect(unconfirmed.recommendationQualified).toBe(false);
    expect(unconfirmed.conditionalWarnings.some((w) => w.includes("+10%"))).toBe(true);

    const confirmedRegional = calculateWorkloadLine(
      makeBase({ provider: "mistral", model: "mistral/mistral-large-4" }),
      [large],
      { mistralRegionalEndpoint: true },
    );
    expect(confirmedRegional.recommendationQualified).toBe(false);
    expect(
      confirmedRegional.conditionalWarnings.some((w) => w.includes("confirmed applicable")),
    ).toBe(true);

    const confirmedGlobal = calculateWorkloadLine(
      makeBase({ provider: "mistral", model: "mistral/mistral-large-4" }),
      [large],
      { mistralRegionalEndpoint: false },
    );
    expect(confirmedGlobal.recommendationQualified).toBe(true);
  });

  it("classifies DeepSeek UTC peak/off-peak transitions down to the second", () => {
    // Monday 2026-12-21 boundaries
    expect(getDeepSeekPricingWindow("2026-12-21T00:59:59Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-21T01:00:00Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T03:59:59Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T04:00:00Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-21T05:59:59Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-21T06:00:00Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T09:59:59Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-21T10:00:00Z")).toBe("off-peak");

    // Friday 2026-12-25 second window boundary
    expect(getDeepSeekPricingWindow("2026-12-25T09:59:59Z")).toBe("peak");
    expect(getDeepSeekPricingWindow("2026-12-25T10:00:00Z")).toBe("off-peak");

    // Weekend off-peak (Saturday & Sunday during weekday peak hours)
    expect(getDeepSeekPricingWindow("2026-12-26T02:00:00Z")).toBe("off-peak");
    expect(getDeepSeekPricingWindow("2026-12-27T07:00:00Z")).toBe("off-peak");

    // Invalid timestamp throws
    expect(() => getDeepSeekPricingWindow("not-a-timestamp")).toThrow(RangeError);
  });

  it("never silently selects DeepSeek off-peak pricing without explicit schedule or UTC timestamp", () => {
    const reportDefault = calculateReport(
      [makeBase({ qualityRequirement: "must stay frontier" })],
      MODEL_CATALOG,
    );
    const defaultLine = reportDefault.lines[0]!;
    expect(defaultLine.pipeline.targetModelId).not.toBe("deepseek/deepseek-v4-pro-offpeak");
    expect(
      defaultLine.topModelOptions.some((o) => o.modelId === "deepseek/deepseek-v4-pro-offpeak"),
    ).toBe(false);

    // Explicit peak UTC timestamp also excludes off-peak
    const peakLine = calculateWorkloadLine(
      makeBase({ qualityRequirement: "must stay frontier" }),
      MODEL_CATALOG,
      { executionTimestampUtc: "2026-12-21T02:30:00Z" },
    );
    expect(
      peakLine.topModelOptions.some((o) => o.modelId === "deepseek/deepseek-v4-pro-offpeak"),
    ).toBe(false);

    // Explicit off-peak UTC timestamp OR explicit off-peak mode enables it
    const offPeakByTime = calculateWorkloadLine(
      makeBase({ qualityRequirement: "must stay frontier" }),
      MODEL_CATALOG,
      { executionTimestampUtc: "2026-12-21T04:00:00Z" },
    );
    expect(
      offPeakByTime.topModelOptions.some((o) => o.modelId === "deepseek/deepseek-v4-pro-offpeak"),
    ).toBe(true);

    // Direct selection of off-peak entry without confirmation marks recommendation unqualified
    const unconfirmedBaseline = calculateWorkloadLine(
      makeBase({
        provider: "deepseek",
        model: "deepseek/deepseek-v4-pro-offpeak",
        qualityRequirement: "must stay frontier",
      }),
      MODEL_CATALOG,
    );
    expect(unconfirmedBaseline.recommendationQualified).toBe(false);
    expect(
      unconfirmedBaseline.conditionalWarnings.some((w) => w.includes("01:00–04:00")),
    ).toBe(true);

    const confirmedBaseline = calculateWorkloadLine(
      makeBase({
        provider: "deepseek",
        model: "deepseek/deepseek-v4-pro-offpeak",
        qualityRequirement: "must stay frontier",
      }),
      MODEL_CATALOG,
      { deepseekScheduleMode: "off-peak" },
    );
    expect(confirmedBaseline.recommendationQualified).toBe(true);
  });

  it("confirms all 18 registry entries carry exact API IDs, official URLs, dates, and expected conditional metadata", () => {
    expect(MODEL_CATALOG).toHaveLength(18);
    for (const model of MODEL_CATALOG) {
      expect(model.apiModelId.length).toBeGreaterThan(2);
      expect(model.pricingSourceUrl).toMatch(/^https:\/\//);
      expect(model.verifiedAt).toBe("2026-12-21");
      if (model.provider === "openai") {
        expect(model.conditionalPricing?.longContextThresholdTokens).toBe(272000);
      }
      if (model.id === "anthropic/claude-haiku-5.5") {
        expect(model.conditionalPricing?.longContextThresholdTokens).toBe(100000);
      }
      if (model.provider === "google") {
        expect(model.conditionalPricing?.cacheStorageFeeHourlyNote).toBeDefined();
      }
      if (model.provider === "mistral") {
        expect(model.conditionalPricing?.regionalPremiumNote).toBeDefined();
      }
      if (model.id === "deepseek/deepseek-v4-pro-offpeak") {
        expect(model.conditionalPricing?.requiresOffPeakSchedule).toBe(true);
      }
    }
  });
});
