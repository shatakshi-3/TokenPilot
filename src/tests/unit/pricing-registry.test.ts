import { describe, expect, it } from "vitest";
import { MODEL_CATALOG, PRICING_LAST_VERIFIED_DATE } from "@/lib/pricing/catalog";
import { calculateReport } from "@/lib/cost-engine";
import type { ProviderId, TaskCategory } from "@/lib/pricing/types";

const REQUIRED_PROVIDERS: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
];

const ALL_TASKS: TaskCategory[] = [
  "chat",
  "classification/extraction",
  "summarisation",
  "code generation",
  "RAG/Q&A",
  "agentic/multi-step",
];

describe("Official Model Pricing Registry", () => {
  it("contains at least 6 providers with flagship, mid, and small tiers (>=18 models)", () => {
    expect(MODEL_CATALOG.length).toBeGreaterThanOrEqual(18);
    const ids = new Set(MODEL_CATALOG.map((m) => m.id));
    expect(ids.size).toBe(MODEL_CATALOG.length);

    for (const provider of REQUIRED_PROVIDERS) {
      const models = MODEL_CATALOG.filter((m) => m.provider === provider);
      expect(models.length).toBeGreaterThanOrEqual(3);
      const tiers = new Set(models.map((m) => m.tier));
      expect(tiers.has("flagship")).toBe(true);
      expect(tiers.has("mid")).toBe(true);
      expect(tiers.has("small")).toBe(true);
    }
  });

  it("enforces USD currency, valid decimal strings, HTTPS sources, and verification dates", () => {
    for (const model of MODEL_CATALOG) {
      expect(model.currency).toBe("USD");
      expect(model.dataStatus).toBe("verified");
      expect(model.inputPricePer1M).toMatch(/^\d+(\.\d+)?$/);
      expect(model.outputPricePer1M).toMatch(/^\d+(\.\d+)?$/);
      expect(Number(model.inputPricePer1M)).toBeGreaterThanOrEqual(0);
      expect(Number(model.outputPricePer1M)).toBeGreaterThanOrEqual(0);
      expect(model.pricingSourceUrl).toMatch(/^https:\/\//);
      expect(model.verifiedAt).toBe(PRICING_LAST_VERIFIED_DATE);

      for (const task of ALL_TASKS) {
        expect(model.taskQualityTier[task]).toBeDefined();
      }
    }
  });

  it("marks cache+batch stacking true only where officially verified (Anthropic)", () => {
    for (const model of MODEL_CATALOG) {
      if (!model.batchPricing) continue;
      if (model.provider === "anthropic") {
        expect(model.batchPricing.stackableWithPromptCaching).toBe(true);
        expect(model.batchPricing.stackingSourceUrl).toMatch(/^https:\/\//);
      } else {
        expect(model.batchPricing.stackableWithPromptCaching).not.toBe(true);
      }
    }
  });

  it("runs deterministic end-to-end calculation against real registry entries", () => {
    const report = calculateReport(
      [
        {
          id: "real-1",
          workloadName: "Support Chatbot",
          provider: "openai",
          model: "openai/gpt-6.2-astra",
          monthlyRequests: 40_000,
          avgInputTokensPerRequest: 2_000, // 80M input -> $640
          avgOutputTokensPerRequest: 500, // 20M output -> $800
          taskCategory: "chat",
          qualityRequirement: "good enough is fine",
          repeatedPrefixPercentage: 60,
          batchEligiblePercentage: 0,
          latencySensitive: true,
        },
      ],
      MODEL_CATALOG,
    );

    expect(report.hasUnverifiedModels).toBe(false);
    expect(report.totals.baselineMonthlyCostUsd).toBe("1440.0000");
    expect(Number(report.totals.monthlySavingsUsd)).toBeGreaterThan(0);
    expect(Number(report.totals.optimizedMonthlyCostUsd)).toBeLessThan(1440);
    expect(report.lines[0]?.topModelOptions.length).toBeGreaterThan(0);
    expect(report.topRecommendations.length).toBeGreaterThan(0);
  });
});
