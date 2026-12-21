import { AlertCircle, CheckCircle2, Layers, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatConservationEquation,
  formatUsd,
  type CompatibilityNote,
  type PortfolioReport,
} from "@/lib/cost-engine";

interface LeverBreakdownProps {
  report: PortfolioReport;
  illustrativeCommittedScenarioEnabled: boolean;
}

function compatibilityLabel(note: CompatibilityNote): {
  label: string;
  variant: "savings" | "assumption" | "neutral";
} {
  switch (note) {
    case "stacked_verified":
      return { label: "Stacked (verified)", variant: "savings" };
    case "not_stacked_unsupported":
      return { label: "Not stacked (unsupported)", variant: "assumption" };
    case "not_stacked_unverified":
      return { label: "Not stacked (unverified)", variant: "assumption" };
    default:
      return { label: "Single / N/A", variant: "neutral" };
  }
}

export function LeverBreakdown({
  report,
  illustrativeCommittedScenarioEnabled,
}: LeverBreakdownProps) {
  return (
    <section aria-labelledby="optimization-levers-heading" className="space-y-4">
      <div>
        <h2
          id="optimization-levers-heading"
          className="text-lg font-semibold tracking-tight text-navy"
        >
          Optimization Levers &amp; Stacking Rules
        </h2>
        <p className="text-xs text-muted-foreground">
          Applied sequentially so no token is discounted twice:{" "}
          <span
            data-testid="conservation-equation"
            className="font-mono text-foreground"
          >
            {formatConservationEquation(
              report.totals.baselineMonthlyCostUsd,
              report.totals.monthlySavingsUsd,
              report.totals.optimizedMonthlyCostUsd,
            )}
          </span>
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <Badge variant="primary" className="w-fit">Step 1 · Mutually exclusive</Badge>
            <CardTitle className="pt-2 text-base">
              Model Downgrade / Routing
            </CardTitle>
            <CardDescription className="text-xs">
              Compares keeping current model, downgrading to the cheapest
              quality-eligible model, or routing simpler requests to a small
              model — never combines downgrade and routing on the same line.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-semibold text-foreground tabular-nums">
              {formatUsd(report.leverContributions.modelOptimizationUsd)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <Badge variant="savings" className="w-fit">Step 2 · Active model rates</Badge>
            <CardTitle className="pt-2 text-base">Prompt Caching</CardTitle>
            <CardDescription className="text-xs">
              Evaluates real provider cache write/read prices on Step 1&apos;s
              active model(s), honoring minimum cacheable token floors. Clamped
              to $0 if write overhead exceeds read savings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-semibold text-foreground tabular-nums">
              {formatUsd(report.leverContributions.promptCachingUsd)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <Badge variant="neutral" className="w-fit">Step 3 · Compatibility-gated</Badge>
            <CardTitle className="pt-2 text-base">Batch Processing</CardTitle>
            <CardDescription className="text-xs">
              Skipped on low-latency workloads. Stacks with caching{" "}
              <strong>only</strong> where official provider documentation
              verifies stacking (currently Anthropic, conservatively applied to
              uncached input + output only).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-semibold text-foreground tabular-nums">
              {formatUsd(report.leverContributions.batchProcessingUsd)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Per-line compatibility status */}
      {report.lines.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
              Per-Line Stacking Compatibility
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Workload</th>
                  <th className="py-2 pr-3 font-medium">Strategy</th>
                  <th className="py-2 pr-3 font-medium">Model step</th>
                  <th className="py-2 pr-3 font-medium">Cache step</th>
                  <th className="py-2 pr-3 font-medium">Batch step</th>
                  <th className="py-2 font-medium">Cache + Batch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.lines.map((line) => {
                  const badge = compatibilityLabel(
                    line.pipeline.cacheBatchCompatibility,
                  );
                  return (
                    <tr key={line.workloadId}>
                      <td className="py-2.5 pr-3 font-medium text-foreground">
                        {line.workloadName}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground capitalize">
                        {line.pipeline.chosenStrategy}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">
                        {formatUsd(line.pipeline.modelStepSavingsUsd)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">
                        {formatUsd(line.pipeline.cacheStepSavingsUsd)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">
                        {formatUsd(line.pipeline.batchStepSavingsUsd)}
                      </td>
                      <td className="py-2.5">
                        <Badge variant={badge.variant}>
                          {badge.variant === "savings" ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : badge.variant === "assumption" ? (
                            <AlertCircle className="h-3 w-3" aria-hidden="true" />
                          ) : null}
                          {badge.label}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}

      {/* Visually Separated Illustrative Meterline Committed-Capacity Scenario (NO promo CTA!) */}
      {illustrativeCommittedScenarioEnabled && report.pricedWorkloadCount > 0 ? (
        <Card
          data-testid="meterline-illustrative-card"
          className="border-dashed border-assumption-border bg-assumption-bg/60"
        >
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="assumption">
                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                Separate illustrative scenario — excluded from core savings
              </Badge>
            </div>
            <CardTitle className="pt-1 text-base text-navy">
              Illustrative Committed-Capacity Discount ({report.totals.committedDiscountPct}% off optimized spend)
            </CardTitle>
            <CardDescription className="text-xs text-slate-700">
              What-if estimate showing an assumed flat{" "}
              {report.totals.committedDiscountPct}% committed-capacity discount
              (Meterline reference assumption) applied on top of core optimized
              spend. Eligibility and actual discount must be confirmed — this is{" "}
              <strong>not</strong> a guaranteed saving or offer.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-assumption-border bg-surface p-3.5">
              <p className="text-xs text-muted-foreground">
                Additional illustrative monthly savings
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-assumption tabular-nums">
                {formatUsd(report.totals.committedScenarioAdditionalSavingsUsd)}
                <span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span>
              </p>
            </div>
            <div className="rounded-lg border border-assumption-border bg-surface p-3.5">
              <p className="text-xs text-muted-foreground">
                Illustrative monthly spend after discount
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-navy tabular-nums">
                {formatUsd(report.totals.committedScenarioMonthlyCostUsd)}
                <span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span>
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
