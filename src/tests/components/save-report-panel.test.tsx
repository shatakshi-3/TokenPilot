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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SaveReportPanel } from "@/components/dashboard/save-report-panel";
import {
  resetSavedReportsCacheForTests,
  SAVED_REPORTS_INDEX_KEY,
} from "@/lib/storage/saved-reports";
import type { WorkloadLineInput } from "@/lib/validation/workload";

const WORKLOADS: WorkloadLineInput[] = [
  {
    id: "w-1",
    workloadName: "Support Chat",
    provider: "anthropic",
    model: "anthropic/claude-sonnet-5.5",
    monthlyRequests: 50_000,
    avgInputTokensPerRequest: 1500,
    avgOutputTokensPerRequest: 500,
    taskCategory: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixPercentage: 40,
    batchEligiblePercentage: 0,
    latencySensitive: true,
    customInputPricePer1M: undefined,
    customOutputPricePer1M: undefined,
    privateNotes: "Never store in localStorage index",
  },
];

beforeEach(() => {
  resetSavedReportsCacheForTests();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SaveReportPanel component", () => {
  it("shows clear offline fallback when database is not configured", () => {
    render(
      <SaveReportPanel databaseConfigured={false} workloads={WORKLOADS} />,
    );
    expect(screen.getByTestId("db-unavailable-notice")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Save Report$/i }),
    ).not.toBeInTheDocument();
  });

  it("saves privately by default and keeps localStorage index free of tokens and privateNotes", async () => {
    const publicId = "AbCdEfGhIjKlMnOpQrStUv";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          report: {
            publicId,
            title: "My Private Audit",
            isPublic: false,
            createdAt: "2026-12-22T05:00:00.000Z",
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<SaveReportPanel databaseConfigured={true} workloads={WORKLOADS} />);

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox).not.toBeChecked();

    fireEvent.change(screen.getByLabelText(/Report title/i), {
      target: { value: "My Private Audit" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Report/i }));

    await waitFor(() => {
      expect(screen.getByText(/Report saved privately/i)).toBeInTheDocument();
    });

    const sentBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(sentBody.isPublic).toBe(false);

    const rawIndex = window.localStorage.getItem(SAVED_REPORTS_INDEX_KEY) ?? "";
    expect(rawIndex).toContain(publicId);
    expect(rawIndex).not.toContain("manageToken");
    expect(rawIndex).not.toContain("Never store in localStorage index");
  });

  it("requires inline confirmation before deleting and toggles visibility via PATCH", async () => {
    const publicId = "ZyXwVuTsRqPoNmLkJiHgFe";
    window.localStorage.setItem(
      SAVED_REPORTS_INDEX_KEY,
      JSON.stringify([
        {
          publicId,
          title: "Toggle Me",
          isPublic: false,
          createdAt: "2026-12-22T05:00:00.000Z",
        },
      ]),
    );

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            report: {
              publicId,
              title: "Toggle Me",
              isPublic: true,
              createdAt: "2026-12-22T05:00:00.000Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ deleted: true, publicId }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(<SaveReportPanel databaseConfigured={true} workloads={WORKLOADS} />);

    fireEvent.click(screen.getByRole("button", { name: /Make Public/i }));
    await waitFor(() => {
      expect(screen.getByText(/is now public at \/r\//i)).toBeInTheDocument();
    });
    expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("PATCH");
    expect(
      screen.getByRole("link", { name: /Open Share Link/i }),
    ).toHaveAttribute("href", `/r/${publicId}`);
    expect(
      screen.getByRole("button", { name: /Copy Link/i }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Delete report Toggle Me/i }),
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1); // Not deleted before confirm!

    fireEvent.click(screen.getByRole("button", { name: /Confirm Delete/i }));
    await waitFor(() => {
      expect(screen.getByText(/Deleted report "Toggle Me"/i)).toBeInTheDocument();
    });
    expect(fetchSpy.mock.calls[1]?.[1]?.method).toBe("DELETE");
  });
});
