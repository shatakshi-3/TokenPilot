import Link from "next/link";
import { AlertTriangle, ExternalLink, Globe, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ExportActions } from "@/components/reports/export-actions";
import {
  formatConservationEquation,
  formatTokenCount,
  formatUsd,
  formatUsdExact,
} from "@/lib/cost-engine/format";
import { publicReportToExportData } from "@/lib/export/types";
import type { PublicReportDto } from "@/lib/reports/types";

interface SharedReportViewProps {
  report: PublicReportDto;
}

/**
 * Strictly public, read-only report view for /r/[publicId].
 * Renders ONLY allowlisted PublicReportDto fields:
 * - Zero private notes, internal IDs, emails, company names, or manage tokens.
 * - Zero Meterline promo CTAs or lead capture forms (Hobby restrictions preserved).
 */
export function SharedReportView({ report }: SharedReportViewProps) {
  const exportData = publicReportToExportData(report);
  const conservationEq = formatConservationEquation(
    report.baselineMonthlyCostUsd,
    report.monthlySavingsUsd,
    report.optimizedMonthlyCostUsd,
  );
  const formattedDate = Number.isNaN(Date.parse(report.createdAt))
    ? report.createdAt
    : new Date(report.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });

  return (
    <article
      className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 sm:py-14"
      data-testid="shared-report-view"
    >
      {/* Header */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">
            <Globe className="mr-1 h-3 w-3" aria-hidden="true" />
            Public sanitized snapshot
          </Badge>
          <Badge variant="neutral">USD ($)</Badge>
          <Badge variant="neutral">Saved {formattedDate}</Badge>
          <Badge variant="assumption">Not indexed · noindex</Badge>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              {report.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Deterministic USD LLM cost estimate using published pricing
              registry <code>{report.pricingVersion}</code> (verified{" "}
              {report.summaryBreakdown.pricingLastVerifiedDate}). Estimates are
              not invoices or guarantees.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="no-print self-start sm:self-auto">
            <Link href="/analyze">
              Build Your Own Analysis
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <ExportActions data={exportData} />
      </header>

      {/* KPI Summary */}
      <section aria-labelledby="shared-kpi-heading" className="space-y-4">
        <h2 id="shared-kpi-heading" className="text-lg font-semibold text-navy">
          Executive Summary
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Baseline monthly spend</CardDescription>
              <CardTitle className="text-2xl tabular-nums text-navy">
                {formatUsdExact(report.baselineMonthlyCostUsd)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Optimized monthly spend</CardDescription>
              <CardTitle className="text-2xl tabular-nums text-navy">
                {formatUsdExact(report.optimizedMonthlyCostUsd)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-savings-border bg-savings-bg/40">
            <CardHeader className="pb-2">
              <CardDescription className="text-savings">
                Est. monthly savings ({report.savingsPercentage}%)
              </CardDescription>
              <CardTitle className="text-2xl tabular-nums text-savings">
                {formatUsdExact(report.monthlySavingsUsd)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Est. annual savings (×12)</CardDescription>
              <CardTitle className="text-2xl tabular-nums text-navy">
                {formatUsd(report.annualSavingsUsd)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        <div className="rounded-xl border border-border bg-surface-muted px-4 py-3 text-xs text-slate-700">
          <span className="font-medium text-navy">Conservation check:</span>{" "}
          <span className="tabular-nums font-mono">{conservationEq}</span>
        </div>

        {report.hasUnverifiedModels ||
        report.summaryBreakdown.unqualifiedRecommendationCount > 0 ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-assumption-border bg-assumption-bg p-4 text-xs text-assumption"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">
              This snapshot includes unverified/custom rates, unavailable
              pricing, or conditional-pricing caveats (
              {report.summaryBreakdown.unqualifiedRecommendationCount} qualified
              workload line
              {report.summaryBreakdown.unqualifiedRecommendationCount === 1
                ? ""
                : "s"}
              ). Review warnings below before changing production models.
            </p>
          </div>
        ) : null}
      </section>

      {/* Lever Contributions + Isolated Illustrative Scenario */}
      <section aria-labelledby="shared-levers-heading" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle id="shared-levers-heading" className="text-base">
              Sequential Savings by Lever
            </CardTitle>
            <CardDescription>
              Ordered to prevent double-counting overlapping discounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">
                Model optimization (downgrade / routing)
              </span>
              <span className="font-medium tabular-nums text-navy">
                {formatUsdExact(
                  report.summaryBreakdown.leverContributions.modelOptimizationUsd,
                )}
                /mo
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Prompt caching</span>
              <span className="font-medium tabular-nums text-navy">
                {formatUsdExact(
                  report.summaryBreakdown.leverContributions.promptCachingUsd,
                )}
                /mo
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Batch processing</span>
              <span className="font-medium tabular-nums text-navy">
                {formatUsdExact(
                  report.summaryBreakdown.leverContributions.batchProcessingUsd,
                )}
                /mo
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-assumption-border bg-assumption-bg/40">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base text-navy">
                Illustrative Committed-Capacity Scenario
              </CardTitle>
              <Badge variant="assumption">Illustrative only</Badge>
            </div>
            <CardDescription>
              Kept separate from core provider savings — no offer or eligibility
              implied.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-700">
                Illustrative {report.committedDiscountPct}% off optimized spend
              </span>
              <span className="font-semibold tabular-nums text-navy">
                {formatUsdExact(report.committedScenarioMonthlyCostUsd)}/mo
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Additional illustrative delta:{" "}
              {formatUsdExact(report.committedScenarioAdditionalSavingsUsd)}/mo.
              Excluded from headline savings totals and percentages.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Workloads Summary Table (NO privateNotes!) */}
      <section aria-labelledby="shared-workloads-heading" className="space-y-3">
        <h2
          id="shared-workloads-heading"
          className="text-lg font-semibold text-navy"
        >
          Workload Breakdown ({report.workloads.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-border bg-surface-muted text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Workload</th>
                <th className="px-4 py-3 font-medium">Current Model</th>
                <th className="px-4 py-3 font-medium text-right">Requests / Tokens</th>
                <th className="px-4 py-3 font-medium text-right">Baseline</th>
                <th className="px-4 py-3 font-medium text-right">Optimized</th>
                <th className="px-4 py-3 font-medium">Strategy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.workloads.map((w) => {
                const isUnavailable = w.lineResult.status === "pricing_unavailable";
                return (
                  <tr key={`${w.sortOrder}-${w.workloadName}`} className="align-top">
                    <td className="px-4 py-3 font-medium text-navy">
                      <div>{w.workloadName}</div>
                      {!w.lineResult.recommendationQualified ? (
                        <Badge variant="assumption" className="mt-1">
                          Qualified caveats
                        </Badge>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                      {w.model}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      <div>{w.monthlyRequests.toLocaleString("en-US")}/mo</div>
                      <div className="text-[11px] text-muted-foreground">
                        {formatTokenCount(w.avgInputTokensPerRequest)} in /{" "}
                        {formatTokenCount(w.avgOutputTokensPerRequest)} out
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-navy">
                      {isUnavailable
                        ? "Unavailable"
                        : formatUsdExact(w.lineResult.baselineMonthlyCostUsd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-savings font-medium">
                      {isUnavailable
                        ? "Unavailable"
                        : formatUsdExact(w.lineResult.optimizedMonthlyCostUsd)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="capitalize">
                        {w.lineResult.pipeline.chosenStrategy} →{" "}
                        {w.lineResult.pipeline.targetModelName}
                      </div>
                      {w.lineResult.conditionalWarnings.length > 0 ? (
                        <p className="mt-1 text-[11px] text-assumption">
                          {w.lineResult.conditionalWarnings[0]}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top Recommendations */}
      {report.summaryBreakdown.topRecommendations.length > 0 ? (
        <section aria-labelledby="shared-recs-heading" className="space-y-3">
          <h2 id="shared-recs-heading" className="text-lg font-semibold text-navy">
            Top Recommendations
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {report.summaryBreakdown.topRecommendations.map((rec, idx) => (
              <Card key={`${rec.workloadId}-${idx}`}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="neutral">#{idx + 1}</Badge>
                    <Badge variant="neutral" className="capitalize">
                      {rec.difficulty} effort
                    </Badge>
                  </div>
                  <CardTitle className="mt-2 text-sm text-navy">
                    {rec.title}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {rec.workloadName} · est.{" "}
                    <strong className="text-savings">
                      {formatUsdExact(rec.estimatedMonthlySavingsUsd)}/mo
                    </strong>
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs leading-relaxed text-slate-700">
                  <p>{rec.rationale}</p>
                  <p className="text-muted-foreground">
                    <strong>Trade-off:</strong> {rec.tradeOffs}
                  </p>
                  <p className="text-muted-foreground">
                    <strong>Validate:</strong> {rec.validationStep}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {/* Pricing Transparency & Disclaimers */}
      <section aria-labelledby="shared-transparency-heading">
        <Card className="bg-surface-muted">
          <CardHeader>
            <CardTitle
              id="shared-transparency-heading"
              className="flex items-center gap-2 text-base"
            >
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              Pricing Transparency &amp; Limitations
            </CardTitle>
            <CardDescription>
              Registry version <code>{report.pricingVersion}</code> · verified{" "}
              {report.summaryBreakdown.pricingLastVerifiedDate}.{" "}
              <Link href="/methodology" className="text-primary underline">
                View methodology &amp; official sources
              </Link>
              .
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <ul className="list-disc space-y-1.5 pl-4">
              {report.summaryBreakdown.disclaimers.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
              <li>
                Social platforms may cache preview images briefly even after a
                report is switched back to private.
              </li>
            </ul>
          </CardContent>
        </Card>
      </section>
    </article>
  );
}
