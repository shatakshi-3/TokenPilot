"use client";

import { useMemo, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ExecutiveSummary } from "@/components/dashboard/executive-summary";
import { LeverBreakdown } from "@/components/dashboard/lever-breakdown";
import { WorkloadRecommendations } from "@/components/dashboard/workload-recommendations";
import { PricingTransparency } from "@/components/dashboard/pricing-transparency";
import { SaveReportPanel } from "@/components/dashboard/save-report-panel";
import { ExportActions } from "@/components/reports/export-actions";
import { portfolioReportToExportData } from "@/lib/export/types";

// Lazy-load Recharts so empty/initial /results avoids downloading the ~130 KB gz chart bundle upfront.
const SpendCharts = dynamic(
  () => import("@/components/dashboard/spend-charts").then((m) => m.SpendCharts),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading spend charts"
        className="grid gap-4 lg:grid-cols-2"
      >
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-[340px] animate-pulse rounded-xl border border-border bg-surface-muted"
          />
        ))}
      </div>
    ),
  },
);
import { calculateReport, type PortfolioReport } from "@/lib/cost-engine";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import type { PublicFeatureFlags } from "@/lib/config/public-flags";
import {
  getServerDraftSnapshot,
  readDraftSnapshot,
  subscribeDraft,
} from "@/lib/storage/draft";

interface ResultsDashboardProps {
  flags: PublicFeatureFlags;
}

export function ResultsDashboard({ flags }: ResultsDashboardProps) {
  const snapshot = useSyncExternalStore(
    subscribeDraft,
    readDraftSnapshot,
    getServerDraftSnapshot,
  );
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const calculation = useMemo<{ report: PortfolioReport | null; error: string | null }>(() => {
    if (!hydrated || snapshot.workloads.length === 0) {
      return { report: null, error: null };
    }
    try {
      const report = calculateReport(snapshot.workloads, MODEL_CATALOG, {
        committedDiscountPct: flags.meterlineDiscountPct,
        highSavingsThresholdUsd: flags.meterlineSavingsThresholdUsd,
        lowSavingsThresholdUsd: flags.lowSavingsThresholdUsd,
      });
      return { report, error: null };
    } catch {
      return {
        report: null,
        error:
          "Unable to calculate results for the current workload draft. Please review your entries in the Workload Analyzer.",
      };
    }
  }, [
    hydrated,
    snapshot.workloads,
    flags.meterlineDiscountPct,
    flags.meterlineSavingsThresholdUsd,
    flags.lowSavingsThresholdUsd,
  ]);

  if (!hydrated) {
    return (
      <Card
        role="status"
        aria-live="polite"
        className="min-h-[168px] border-dashed border-border-strong bg-surface-muted"
      >
        <CardHeader>
          <CardTitle as="h2" className="text-muted-foreground">
            Loading saved workload draft…
          </CardTitle>
          <CardDescription>
            Reading local browser draft. No placeholder savings are shown.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const displayError = snapshot.error ?? calculation.error;
  if (displayError) {
    return (
      <Card role="alert" className="border-red-200 bg-danger-bg/40">
        <CardHeader>
          <CardTitle as="h2" className="flex items-center gap-2 text-danger">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            Unable to load dashboard results
          </CardTitle>
          <CardDescription className="text-slate-700">
            {displayError}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/analyze">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Return to Workload Analyzer
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (snapshot.workloads.length === 0 || !calculation.report) {
    return (
      <Card className="min-h-[168px] border-dashed border-border-strong bg-surface-muted">
        <CardHeader>
          <CardTitle as="h2">No workloads to analyze yet</CardTitle>
          <CardDescription>
            Add at least one AI workload line in the Workload Analyzer to see
            deterministic USD costs, Recharts breakdowns, and model
            recommendations. No placeholder numbers are shown here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/analyze">
              Go to Workload Analyzer
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const report = calculation.report;

  return (
    <div className="space-y-10">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="neutral">
            {snapshot.workloads.length} workload{" "}
            {snapshot.workloads.length === 1 ? "line" : "lines"}
          </Badge>
          <Badge variant="neutral">Local draft · no URL query PII</Badge>
          {flags.appMode === "prototype" ? (
            <Badge variant="assumption">
              Prototype · promo CTAs &amp; lead capture disabled
            </Badge>
          ) : null}
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/analyze">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Workloads
          </Link>
        </Button>
      </div>

      {/* Offline-safe Exports (Markdown / JSON / Print / Copy Summary) */}
      <ExportActions
        data={portfolioReportToExportData(report, snapshot.workloads)}
      />

      {/* Partial Data Warning */}
      {report.unpricedWorkloadCount > 0 ? (
        <div
          role="alert"
          data-testid="partial-data-banner"
          className="flex items-start gap-2.5 rounded-xl border border-assumption-border bg-assumption-bg p-4 text-xs text-assumption"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Partial results:</strong> {report.unpricedWorkloadCount}{" "}
            workload line{report.unpricedWorkloadCount === 1 ? " is" : "s are"}{" "}
            missing verified USD pricing and{" "}
            {report.unpricedWorkloadCount === 1 ? "is" : "are"} excluded from
            portfolio totals and charts (never assumed to cost $0). Edit{" "}
            <Link href="/analyze" className="underline font-medium">
              your workloads
            </Link>{" "}
            to supply custom USD rates per 1M tokens.
          </p>
        </div>
      ) : null}

      <ExecutiveSummary
        report={report}
        lowSavingsThresholdUsd={flags.lowSavingsThresholdUsd}
        meterlineSavingsThresholdUsd={flags.meterlineSavingsThresholdUsd}
      />

      <SpendCharts report={report} />

      <LeverBreakdown
        report={report}
        illustrativeCommittedScenarioEnabled={
          flags.illustrativeCommittedScenarioEnabled
        }
      />

      <WorkloadRecommendations report={report} />

      <PricingTransparency report={report} />

      <SaveReportPanel
        databaseConfigured={flags.databaseConfigured}
        transactionalEmailEnabled={flags.transactionalEmailEnabled}
        workloads={snapshot.workloads}
      />
    </div>
  );
}
