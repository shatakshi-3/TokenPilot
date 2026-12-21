import { AlertCircle, CheckCircle2, ExternalLink, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatTokenCount,
  formatUsd,
  type PortfolioReport,
} from "@/lib/cost-engine";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";

interface WorkloadRecommendationsProps {
  report: PortfolioReport;
}

export function WorkloadRecommendations({
  report,
}: WorkloadRecommendationsProps) {
  const findSourceUrl = (provider: string, modelId: string): string | null => {
    const match = MODEL_CATALOG.find(
      (m) => m.id === modelId || (m.provider === provider && m.apiModelId === modelId),
    );
    return match?.pricingSourceUrl ?? null;
  };

  return (
    <section aria-labelledby="recommendations-heading" className="space-y-5">
      <div>
        <h2
          id="recommendations-heading"
          className="text-lg font-semibold tracking-tight text-navy"
        >
          Workload Breakdown &amp; Top Three Model Recommendations
        </h2>
        <p className="text-xs text-muted-foreground">
          Each recommendation displays its quality-tier compatibility, source
          link, and qualification status. Unqualified lines are never presented
          as guaranteed savings.
        </p>
      </div>

      {/* Portfolio Top 3 Actionable Recommendations */}
      {report.topRecommendations.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-3">
          {report.topRecommendations.map((rec, index) => {
            const parentLine = report.lines.find((l) => l.workloadId === rec.workloadId);
            const hasCaveat = parentLine ? !parentLine.recommendationQualified : false;
            const isOverride = parentLine?.pricingSource === "user_provided";
            return (
              <Card key={`${rec.workloadId}-${index}`} className="flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="primary">#{index + 1} priority</Badge>
                    <Badge
                      variant={
                        rec.difficulty === "low"
                          ? "savings"
                          : rec.difficulty === "medium"
                            ? "assumption"
                            : "neutral"
                      }
                    >
                      {rec.difficulty} effort
                    </Badge>
                  </div>
                  {hasCaveat || isOverride ? (
                    <Badge variant="assumption" className="mt-1 w-fit text-[10px]">
                      <AlertCircle className="h-3 w-3" aria-hidden="true" />
                      {isOverride ? "Custom override · caveats apply" : "Qualified with caveats"}
                    </Badge>
                  ) : null}
                  <CardTitle className="pt-2 text-sm">{rec.title}</CardTitle>
                  <CardDescription className="text-xs">{rec.action}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 space-y-2 text-xs text-muted-foreground">
                  <p className="font-mono text-base font-semibold text-savings tabular-nums">
                    {formatUsd(rec.estimatedMonthlySavingsUsd)}/mo est.
                  </p>
                  <p>
                    <strong className="text-foreground">Why:</strong> {rec.rationale}
                  </p>
                  <p>
                    <strong className="text-foreground">Trade-off:</strong>{" "}
                    {rec.tradeOffs}
                  </p>
                  <p>
                    <strong className="text-foreground">Validate:</strong>{" "}
                    {rec.validationStep}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* Per-Workload Detail Cards */}
      <div className="space-y-4">
        {report.lines.map((line) => {
          const baselineSourceUrl = findSourceUrl(line.provider, line.model);
          return (
            <Card key={line.workloadId} className="overflow-hidden">
              <CardHeader className="border-b border-border bg-surface-muted/60 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">
                        {line.workloadName}
                      </CardTitle>
                      {line.status === "pricing_unavailable" ? (
                        <Badge variant="danger">
                          <AlertCircle className="h-3 w-3" aria-hidden="true" />
                          Pricing unavailable
                        </Badge>
                      ) : line.recommendationQualified ? (
                        <Badge variant="savings">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Qualified
                        </Badge>
                      ) : (
                        <Badge variant="assumption">
                          <AlertCircle className="h-3 w-3" aria-hidden="true" />
                          Qualified with caveats
                        </Badge>
                      )}
                      {line.pricingSource === "user_provided" ? (
                        <Badge variant="assumption">
                          User-provided override (unverified)
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Baseline model:{" "}
                      <span className="font-mono text-foreground">{line.model}</span>{" "}
                      · Input: {formatTokenCount(line.monthlyInputTokens)} tok
                      {line.status === "calculated"
                        ? ` (${formatUsd(line.baselineInputCostUsd)})`
                        : ""}{" "}
                      · Output: {formatTokenCount(line.monthlyOutputTokens)} tok
                      {line.status === "calculated"
                        ? ` (${formatUsd(line.baselineOutputCostUsd)})`
                        : ""}
                    </p>
                  </div>

                  {line.status === "calculated" ? (
                    <div className="text-left sm:text-right">
                      <p className="font-mono text-lg font-semibold text-foreground tabular-nums">
                        {formatUsd(line.baselineMonthlyCostUsd)} →{" "}
                        <span className="text-primary">
                          {formatUsd(line.optimizedMonthlyCostUsd)}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Est. savings:{" "}
                        <span className="font-mono font-medium text-savings tabular-nums">
                          {formatUsd(line.monthlySavingsUsd)}/mo ({line.savingsPercentage}%)
                        </span>
                      </p>
                    </div>
                  ) : null}
                </div>

                <p className="pt-2 text-xs leading-relaxed text-slate-700">
                  {line.oneSentenceReason}
                </p>

                {baselineSourceUrl ? (
                  <a
                    href={baselineSourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex w-fit items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    {line.pricingSource === "user_provided"
                      ? "Official registry pricing reference (overridden by custom rates)"
                      : "Official baseline pricing source"}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-4 pt-5">
                {/* Conditional Pricing Warnings */}
                {line.conditionalWarnings.length > 0 ? (
                  <div
                    role="note"
                    className="space-y-1.5 rounded-lg border border-assumption-border bg-assumption-bg p-3 text-xs text-assumption"
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Conditional pricing warnings (not guaranteed savings)
                    </p>
                    <ul className="space-y-1 pl-5 list-disc">
                      {line.conditionalWarnings.map((warn, idx) => (
                        <li key={idx}>{warn}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {/* Top 3 Model Recommendations Table */}
                {line.topModelOptions.length > 0 ? (
                  <div className="overflow-x-auto">
                    <p className="mb-2 text-xs font-semibold text-foreground">
                      Top {line.topModelOptions.length} quality-eligible model options
                    </p>
                    <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground">
                          <th className="py-2 pr-3 font-medium">Model / Provider</th>
                          <th className="py-2 pr-3 font-medium">Quality Tier</th>
                          <th className="py-2 pr-3 font-medium">Est. Cost / mo</th>
                          <th className="py-2 pr-3 font-medium">Savings vs Base</th>
                          <th className="py-2 pr-3 font-medium">Assumptions / Trade-off</th>
                          <th className="py-2 font-medium">Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {line.topModelOptions.map((opt) => (
                          <tr key={opt.modelId}>
                            <td className="py-2.5 pr-3">
                              <p className="font-medium text-foreground">
                                {opt.modelName}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {opt.providerLabel}
                              </p>
                            </td>
                            <td className="py-2.5 pr-3">
                              <Badge
                                variant={
                                  opt.qualityTier === "frontier"
                                    ? "primary"
                                    : opt.qualityTier === "balanced"
                                      ? "neutral"
                                      : "assumption"
                                }
                              >
                                {opt.qualityTier}
                              </Badge>
                            </td>
                            <td className="py-2.5 pr-3 font-mono tabular-nums">
                              {formatUsd(opt.monthlyCostUsd)}
                            </td>
                            <td className="py-2.5 pr-3 font-mono tabular-nums text-savings">
                              {formatUsd(opt.monthlySavingsVsCurrentUsd)}
                            </td>
                            <td className="py-2.5 pr-3 text-muted-foreground max-w-xs">
                              {opt.tradeOff}
                            </td>
                            <td className="py-2.5">
                              {opt.pricingSourceUrl ? (
                                <a
                                  href={opt.pricingSourceUrl}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  className="inline-flex items-center gap-1 text-primary hover:underline"
                                >
                                  Pricing
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              ) : (
                                <span className="text-muted-foreground">Unavailable</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 rounded-lg border border-border bg-surface-muted p-3 text-xs text-muted-foreground">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <p>
                      No alternative models met this line&apos;s verified pricing,
                      context-length, schedule, and quality-tier eligibility filters.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
