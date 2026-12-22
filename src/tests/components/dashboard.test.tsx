// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResultsDashboard } from "@/components/dashboard/results-dashboard";
import { ExecutiveSummary } from "@/components/dashboard/executive-summary";
import { LeverBreakdown } from "@/components/dashboard/lever-breakdown";
import { WorkloadRecommendations } from "@/components/dashboard/workload-recommendations";
import { calculateReport } from "@/lib/cost-engine";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import type { PublicFeatureFlags } from "@/lib/config/public-flags";
import {
  resetDraftCacheForTests,
  WORKLOAD_DRAFT_STORAGE_KEY,
  writeDraftWorkloads,
} from "@/lib/storage/draft";

// Recharts ResponsiveContainer relies on ResizeObserver in real browsers.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  resetDraftCacheForTests();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const HOBBY_FLAGS: PublicFeatureFlags = {
  appMode: "prototype",
  currency: "USD",
  illustrativeCommittedScenarioEnabled: true,
  meterlineCtaEnabled: false,
  leadCaptureEnabled: false,
  transactionalEmailEnabled: false,
  aiIntakeEnabled: false,
  databaseConfigured: false,
  meterlineSavingsThresholdUsd: 1000,
  lowSavingsThresholdUsd: 50,
  meterlineDiscountPct: 20,
};

describe("Results Dashboard Components (Phase 7)", () => {
  it("renders empty state cleanly with recovery link to /analyze and zero mock savings", () => {
    render(<ResultsDashboard flags={HOBBY_FLAGS} />);
    expect(screen.getByText(/No workloads to analyze yet/i)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Go to Workload Analyzer/i });
    expect(link).toHaveAttribute("href", "/analyze");
  });

  it("renders error state safely when localStorage draft is corrupted JSON", () => {
    window.localStorage.setItem(WORKLOAD_DRAFT_STORAGE_KEY, "{broken-json");
    render(<ResultsDashboard flags={HOBBY_FLAGS} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/corrupted JSON/i);
    expect(
      screen.getByRole("link", { name: /Return to Workload Analyzer/i }),
    ).toHaveAttribute("href", "/analyze");
  });

  it("handles oversized drafts and blocked localStorage getItem errors without infinite loops", () => {
    window.localStorage.setItem(WORKLOAD_DRAFT_STORAGE_KEY, "x".repeat(250_001));
    render(<ResultsDashboard flags={HOBBY_FLAGS} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/exceeded the safe size limit/i);

    cleanup();
    resetDraftCacheForTests();
    const spy = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new DOMException("Blocked", "SecurityError");
      });
    try {
      render(<ResultsDashboard flags={HOBBY_FLAGS} />);
      expect(screen.getByRole("alert")).toHaveTextContent(/unavailable or blocked/i);
    } finally {
      spy.mockRestore();
    }
  });

  it("renders accurate baseline vs optimized totals, Meterline separation, and NO promo CTA on Hobby", () => {
    writeDraftWorkloads([
      {
        id: "dash-1",
        workloadName: "Support Chatbot",
        provider: "openai",
        model: "openai/gpt-6.2-astra",
        monthlyRequests: 40_000,
        avgInputTokensPerRequest: 2_000,
        avgOutputTokensPerRequest: 500,
        maxInputTokensPerRequest: 4_000,
        taskCategory: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixPercentage: 60,
        batchEligiblePercentage: 0,
        latencySensitive: true,
        customInputPricePer1M: undefined,
        customOutputPricePer1M: undefined,
        privateNotes: "CONFIDENTIAL-INTERNAL-NOTE",
      },
    ]);

    render(<ResultsDashboard flags={HOBBY_FLAGS} />);

    // Baseline: 80M * $8 + 20M * $40 = $640 + $800 = $1,440
    expect(screen.getByTestId("kpi-baseline")).toHaveTextContent("$1,440");
    expect(screen.getByTestId("kpi-savings-pct")).toHaveTextContent("%");
    expect(screen.getByTestId("meterline-illustrative-card")).toHaveTextContent(
      /excluded from core savings/i,
    );
    // High-savings notice shows (> $1,000) WITHOUT any promotional Meterline CTA or email form
    expect(screen.getByTestId("high-savings-notice")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText(/Book a call/i)).not.toBeInTheDocument();
    // Private notes must NOT be rendered on the dashboard
    expect(screen.queryByText(/CONFIDENTIAL-INTERNAL-NOTE/)).not.toBeInTheDocument();
  });

  it("displays honest zero-savings state without inventing savings", () => {
    const cheapestModel = MODEL_CATALOG.find((m) => m.id === "groq/gpt-oss-20b")!;
    // Restrict registry to current model with caching/batch off to exercise exact 0% savings path
    const report = calculateReport(
      [
        {
          id: "zero-1",
          workloadName: "Lean Classifier",
          provider: cheapestModel.provider,
          model: cheapestModel.id,
          monthlyRequests: 100,
          avgInputTokensPerRequest: 200,
          avgOutputTokensPerRequest: 50,
          maxInputTokensPerRequest: 200,
          taskCategory: "classification/extraction",
          qualityRequirement: "cheapest that works",
          repeatedPrefixPercentage: 0,
          batchEligiblePercentage: 0,
          latencySensitive: true,
        },
      ],
      [cheapestModel],
    );

    render(
      <ExecutiveSummary
        report={report}
        lowSavingsThresholdUsd={50}
        meterlineSavingsThresholdUsd={1000}
      />,
    );

    expect(screen.getByTestId("kpi-monthly-savings")).toHaveTextContent("$0.00");
    expect(screen.getByTestId("kpi-savings-pct")).toHaveTextContent("0.00%");
    expect(screen.getByTestId("low-savings-notice")).toHaveTextContent(
      /No eligible savings were found/i,
    );
  });

  it("handles missing pricing (partial results), unqualified warnings, and custom overrides clearly", () => {
    writeDraftWorkloads([
      {
        id: "partial-1",
        workloadName: "Unlisted Model Line",
        provider: "openai",
        model: "openai/does-not-exist",
        monthlyRequests: 5_000,
        avgInputTokensPerRequest: 1_000,
        avgOutputTokensPerRequest: 200,
        taskCategory: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
        latencySensitive: true,
        customInputPricePer1M: undefined,
        customOutputPricePer1M: undefined,
        privateNotes: "",
      },
      {
        id: "override-1",
        workloadName: "Negotiated Contract Line",
        provider: "custom",
        model: "internal-llm",
        monthlyRequests: 10_000,
        avgInputTokensPerRequest: 1_000,
        avgOutputTokensPerRequest: 500,
        taskCategory: "summarisation",
        qualityRequirement: "good enough is fine",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
        latencySensitive: true,
        customInputPricePer1M: "2.00",
        customOutputPricePer1M: "6.00",
        privateNotes: "",
      },
      {
        id: "unqual-1",
        workloadName: "Omitted Max Input Line",
        provider: "openai",
        model: "openai/gpt-6.2-astra",
        monthlyRequests: 1_000,
        avgInputTokensPerRequest: 50_000,
        avgOutputTokensPerRequest: 1_000,
        // maxInputTokensPerRequest intentionally omitted!
        taskCategory: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
        latencySensitive: true,
        customInputPricePer1M: undefined,
        customOutputPricePer1M: undefined,
        privateNotes: "",
      },
    ]);

    render(<ResultsDashboard flags={HOBBY_FLAGS} />);

    expect(screen.getByTestId("partial-data-banner")).toHaveTextContent(
      /1 workload line is missing verified USD pricing/i,
    );
    expect(screen.getByText(/Pricing unavailable/i)).toBeInTheDocument();
    expect(
      screen.getByText(/User-provided override \(unverified\)/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Qualified with caveats/i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(/maximum input tokens not provided/i).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("supports keyboard-accessible chart grouping toggle and exposes non-double-counted lever rules", async () => {
    const opus = MODEL_CATALOG.find((m) => m.id === "anthropic/claude-opus-5.5")!;
    // Restrict registry to Anthropic Opus 5.5 so Step 1 stays on Anthropic to verify Stacked (verified) badge
    const report = calculateReport(
      [
        {
          id: "toggle-1",
          workloadName: "Batch Summary",
          provider: "anthropic",
          model: "anthropic/claude-opus-5.5",
          monthlyRequests: 10_000,
          avgInputTokensPerRequest: 10_000,
          avgOutputTokensPerRequest: 1_000,
          maxInputTokensPerRequest: 10_000,
          taskCategory: "summarisation",
          qualityRequirement: "must stay frontier",
          repeatedPrefixPercentage: 80,
          batchEligiblePercentage: 100,
          latencySensitive: false,
        },
      ],
      [opus],
    );

    render(
      <>
        <LeverBreakdown
          report={report}
          illustrativeCommittedScenarioEnabled={true}
        />
        <WorkloadRecommendations report={report} />
      </>,
    );

    expect(screen.getByText(/Stacked \(verified\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Applied sequentially/i)).toBeInTheDocument();
    expect(screen.getByTestId("meterline-illustrative-card")).toBeInTheDocument();

    // Test interactive Provider/Model toggle button accessibility in full dashboard
    writeDraftWorkloads([
      {
        id: "toggle-2",
        workloadName: "Interactive Toggle Line",
        provider: "openai",
        model: "openai/gpt-6.2-sol",
        monthlyRequests: 10_000,
        avgInputTokensPerRequest: 1_000,
        avgOutputTokensPerRequest: 500,
        maxInputTokensPerRequest: 2_000,
        taskCategory: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
        latencySensitive: true,
        customInputPricePer1M: undefined,
        customOutputPricePer1M: undefined,
        privateNotes: "",
      },
    ]);
    cleanup();
    render(<ResultsDashboard flags={HOBBY_FLAGS} />);

    const modelBtn = await screen.findByRole("button", { name: /^Model$/i });
    const providerBtn = screen.getByRole("button", { name: /^Provider$/i });
    expect(providerBtn).toHaveAttribute("aria-pressed", "true");
    expect(modelBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(modelBtn);
    expect(modelBtn).toHaveAttribute("aria-pressed", "true");
    expect(providerBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Spend by Model")).toBeInTheDocument();
  });
});
