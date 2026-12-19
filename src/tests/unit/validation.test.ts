import { describe, expect, it } from "vitest";
import {
  MAX_MONTHLY_REQUESTS,
  MAX_TOKENS_PER_REQUEST,
  MAX_WORKLOAD_LINES,
  workloadLineSchema,
  workloadListSchema,
} from "@/lib/validation/workload";

const validLine = {
  id: "line-1",
  workloadName: "Support Chatbot",
  provider: "openai" as const,
  model: "openai/mid-pending",
  monthlyRequests: 50000,
  avgInputTokensPerRequest: 1500,
  avgOutputTokensPerRequest: 500,
  taskCategory: "chat" as const,
  qualityRequirement: "good enough is fine" as const,
  repeatedPrefixPercentage: 60,
  batchEligiblePercentage: 0,
  latencySensitive: true,
  privateNotes: "",
};

describe("Workload Zod v4 Validation", () => {
  it("accepts a valid workload line", () => {
    const result = workloadLineSchema.safeParse(validLine);
    expect(result.success).toBe(true);
  });

  it("rejects negative or non-integer requests and tokens", () => {
    expect(
      workloadLineSchema.safeParse({ ...validLine, monthlyRequests: -5 }).success,
    ).toBe(false);
    expect(
      workloadLineSchema.safeParse({ ...validLine, monthlyRequests: 12.5 }).success,
    ).toBe(false);
    expect(
      workloadLineSchema.safeParse({ ...validLine, avgInputTokensPerRequest: -1 }).success,
    ).toBe(false);
  });

  it("rejects oversized counts, percentages >100, and oversized strings", () => {
    expect(
      workloadLineSchema.safeParse({
        ...validLine,
        monthlyRequests: MAX_MONTHLY_REQUESTS + 1,
      }).success,
    ).toBe(false);
    expect(
      workloadLineSchema.safeParse({
        ...validLine,
        avgOutputTokensPerRequest: MAX_TOKENS_PER_REQUEST + 1,
      }).success,
    ).toBe(false);
    expect(
      workloadLineSchema.safeParse({ ...validLine, repeatedPrefixPercentage: 101 }).success,
    ).toBe(false);
    expect(
      workloadLineSchema.safeParse({ ...validLine, workloadName: "a".repeat(101) }).success,
    ).toBe(false);
    expect(
      workloadLineSchema.safeParse({ ...validLine, privateNotes: "x".repeat(501) }).success,
    ).toBe(false);
  });

  it("requires both custom USD prices for custom provider and rejects partial pairs", () => {
    expect(
      workloadLineSchema.safeParse({
        ...validLine,
        provider: "custom",
        model: "my-private-model",
      }).success,
    ).toBe(false);

    expect(
      workloadLineSchema.safeParse({
        ...validLine,
        customInputPricePer1M: "2.50",
        customOutputPricePer1M: "",
      }).success,
    ).toBe(false);

    expect(
      workloadLineSchema.safeParse({
        ...validLine,
        provider: "custom",
        model: "my-private-model",
        customInputPricePer1M: "2.50",
        customOutputPricePer1M: "10.00",
      }).success,
    ).toBe(true);
  });

  it("rejects empty lists and oversized workload collections (> MAX_WORKLOAD_LINES)", () => {
    expect(workloadListSchema.safeParse([]).success).toBe(false);
    const tooMany = Array.from({ length: MAX_WORKLOAD_LINES + 1 }, (_, i) => ({
      ...validLine,
      id: `line-${i}`,
    }));
    expect(workloadListSchema.safeParse(tooMany).success).toBe(false);
  });
});
