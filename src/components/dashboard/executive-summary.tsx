import { AlertCircle, ArrowDownRight, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatUsdExact, type PortfolioReport } from "@/lib/cost-engine";

interface ExecutiveSummaryProps {
  report: PortfolioReport;
  lowSavingsThresholdUsd: number;
  meterlineSavingsThresholdUsd: number;
}

export function ExecutiveSummary({
  report,
  lowSavingsThresholdUsd,
  meterlineSavingsThresholdUsd,
}: ExecutiveSummaryProps) {
  const hasSavings = Number(report.totals.monthlySavingsUsd) > 0;
  const hasPartialMissing = report.unpricedWorkloadCount > 0;
  const hasCaveats = report.unqualifiedRecommendationCount > 0;

  return (
    <section aria-labelledby="executive-summary-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="executive-summary-heading"
          className="text-lg font-semibold tracking-tight text-navy"
        >
          Executive Summary
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="assumption">
            <Info className="h-3 w-3" aria-hidden="true" />
            Estimates from published USD rates — not verified billing data
          </Badge>
          {hasCaveats ? (
            <Badge variant="assumption">
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
              {report.unqualifiedRecommendationCount} line
              {report.unqualifiedRecommendationCount === 1 ? "" : "s"} qualified with caveats
            </Badge>
          ) : report.pricedWorkloadCount > 0 ? (
            <Badge variant="savings">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              All priced lines qualified
            </Badge>
          ) : null}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Current estimated monthly spend
            </p>
            <p
              data-testid="kpi-baseline"
              className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatUsdExact(report.totals.baselineMonthlyCostUsd)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {report.pricedWorkloadCount} priced
              {hasPartialMissing
                ? ` · ${report.unpricedWorkloadCount} unavailable`
                : ""}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Optimized estimated monthly spend
            </p>
            <p
              data-testid="kpi-optimized"
              className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-primary tabular-nums"
            >
              {formatUsdExact(report.totals.optimizedMonthlyCostUsd)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Core levers only (no double-count)
            </p>
          </CardContent>
        </Card>

        <Card
          className={
            hasSavings ? "border-savings-border bg-savings-bg/60" : "bg-surface"
          }
        >
          <CardContent className="p-5">
            <p
              className={`text-xs font-medium ${
                hasSavings ? "text-savings" : "text-muted-foreground"
              }`}
            >
              Estimated monthly savings (USD)
            </p>
            <p
              data-testid="kpi-monthly-savings"
              className={`mt-1.5 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                hasSavings ? "text-savings" : "text-foreground"
              }`}
            >
              {formatUsdExact(report.totals.monthlySavingsUsd)}
            </p>
            <p
              className={`mt-1 text-xs ${
                hasSavings ? "text-savings/90" : "text-muted-foreground"
              }`}
            >
              Projected annual: {formatUsdExact(report.totals.annualSavingsUsd)}/yr (×12)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Estimated savings percentage
            </p>
            <p
              data-testid="kpi-savings-pct"
              className="mt-1.5 flex items-baseline gap-1.5 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {report.totals.savingsPercentage}%
              {hasSavings ? (
                <ArrowDownRight
                  className="h-4 w-4 text-savings"
                  aria-hidden="true"
                />
              ) : null}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Excludes illustrative committed scenario
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Honest Low-Savings State */}
      {report.savingsTier === "low" && report.pricedWorkloadCount > 0 ? (
        <div
          role="note"
          data-testid="low-savings-notice"
          className="flex items-start gap-3 rounded-xl border border-border-strong bg-surface-muted p-4 text-sm text-muted-foreground"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-savings"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-foreground">
              Estimated savings are under ${lowSavingsThresholdUsd.toLocaleString("en-US")}/month
            </p>
            <p className="mt-1 text-xs leading-relaxed">
              {hasSavings
                ? "Your current configuration already appears fairly cost-efficient under your quality, latency, and verified pricing constraints. TokenPilot will not invent larger savings."
                : "No eligible savings were found under your stated quality, latency, and verified pricing constraints. Consider relaxing quality/batch eligibility if appropriate — or keep your current stack."}
            </p>
          </div>
        </div>
      ) : null}

      {/* High-Savings Informational Note (NO promo CTA / NO lead capture on Hobby!) */}
      {report.savingsTier === "high" ? (
        <div
          role="note"
          data-testid="high-savings-notice"
          className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-sm text-slate-800"
        >
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-semibold text-navy">
              High estimated optimization opportunity (&gt;${meterlineSavingsThresholdUsd.toLocaleString("en-US")}/month)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              These workloads exceed ${meterlineSavingsThresholdUsd.toLocaleString("en-US")}/month
              in estimated core savings. A separate illustrative committed-capacity
              scenario is shown below for planning reference only (promotional
              CTAs and lead collection are disabled on this non-commercial prototype).
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
