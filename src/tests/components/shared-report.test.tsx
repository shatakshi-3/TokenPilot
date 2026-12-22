// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportActions } from "@/components/reports/export-actions";
import { SharedReportView } from "@/components/reports/shared-report-view";
import { UnavailableReportState } from "@/components/reports/unavailable-report-state";
import { calculateReport } from "@/lib/cost-engine";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { publicReportToExportData } from "@/lib/export/types";
import type { PublicReportDto } from "@/lib/reports/types";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function buildPublicReport(): PublicReportDto {
  const input = {
    id: "w-1",
    workloadName: "Support Chat",
    provider: "openai" as const,
    model: "openai/gpt-6.2-astra",
    monthlyRequests: 40_000,
    avgInputTokensPerRequest: 2000,
    avgOutputTokensPerRequest: 500,
    maxInputTokensPerRequest: 4000,
    taskCategory: "chat" as const,
    qualityRequirement: "good enough is fine" as const,
    repeatedPrefixPercentage: 60,
    batchEligiblePercentage: 0,
    latencySensitive: true,
    privateNotes: "NEVER-SHOW-ON-PUBLIC-VIEW",
  };
  const calc = calculateReport([input], MODEL_CATALOG);
  return {
    publicId: "PublicSampleReport01",
    title: "Shared Support Analysis",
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
        workloadName: input.workloadName,
        provider: input.provider,
        model: input.model,
        monthlyRequests: input.monthlyRequests,
        avgInputTokensPerRequest: input.avgInputTokensPerRequest,
        avgOutputTokensPerRequest: input.avgOutputTokensPerRequest,
        taskCategory: input.taskCategory,
        qualityRequirement: input.qualityRequirement,
        repeatedPrefixPercentage: input.repeatedPrefixPercentage,
        batchEligiblePercentage: input.batchEligiblePercentage,
        latencySensitive: input.latencySensitive,
        lineResult: calc.lines[0]!,
      },
    ],
    createdAt: "2026-12-22T06:00:00.000Z",
  };
}

describe("SharedReportView, UnavailableReportState, and ExportActions", () => {
  it("renders public report with conservation equation, disclaimers, NO privateNotes, and NO promo CTA", () => {
    const report = buildPublicReport();
    render(<SharedReportView report={report} />);

    expect(screen.getByText("Shared Support Analysis")).toBeInTheDocument();
    expect(screen.getByText(/Conservation check:/i)).toBeInTheDocument();
    expect(screen.getByText(/Illustrative Committed-Capacity Scenario/i)).toBeInTheDocument();
    expect(screen.getByText(/Social platforms may cache preview images/i)).toBeInTheDocument();
    expect(screen.queryByText(/NEVER-SHOW-ON-PUBLIC-VIEW/)).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /email/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Book a call/i)).not.toBeInTheDocument();
  });

  it("renders honest not_found and database_unavailable states", () => {
    const { rerender } = render(<UnavailableReportState reason="not_found" />);
    expect(screen.getByTestId("shared-report-not_found")).toBeInTheDocument();
    expect(screen.getByText(/Saved Reports → Load/i)).toBeInTheDocument();

    rerender(<UnavailableReportState reason="database_unavailable" />);
    expect(
      screen.getByTestId("shared-report-database_unavailable"),
    ).toBeInTheDocument();
    expect(screen.getByText(/offline or unconfigured/i)).toBeInTheDocument();
  });

  it("supports Markdown download, JSON download, Print, and Copy Summary", async () => {
    const data = publicReportToExportData(buildPublicReport());
    const writeText = vi.fn().mockResolvedValue(undefined);
    const printSpy = vi.fn();
    const createObjectUrl = vi.fn().mockReturnValue("blob:mock");
    const revokeObjectUrl = vi.fn();
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    vi.stubGlobal("print", printSpy);
    URL.createObjectURL = createObjectUrl;
    URL.revokeObjectURL = revokeObjectUrl;

    render(<ExportActions data={data} />);

    fireEvent.click(screen.getByRole("button", { name: /Download Markdown/i }));
    expect(createObjectUrl).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Download JSON/i }));
    expect(createObjectUrl).toHaveBeenCalledTimes(2);
    expect(clickSpy).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: /Print/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Copy Summary/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0]?.[0]).toContain("Conservation:");
  });
});
