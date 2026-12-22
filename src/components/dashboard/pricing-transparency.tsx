import { ExternalLink, FileCheck2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PortfolioReport } from "@/lib/cost-engine";
import {
  MODEL_CATALOG,
  PRICING_LAST_VERIFIED_DATE,
  PRICING_REGISTRY_VERSION,
} from "@/lib/pricing/catalog";

interface PricingTransparencyProps {
  report: PortfolioReport;
}

export function PricingTransparency({ report }: PricingTransparencyProps) {
  const uniqueSources = Array.from(
    new Map(
      MODEL_CATALOG.filter((m) => m.pricingSourceUrl !== null).map((m) => [
        m.provider,
        { label: m.providerLabel, url: m.pricingSourceUrl! },
      ]),
    ).values(),
  );

  const userOverrideLines = report.lines.filter(
    (line) => line.pricingSource === "user_provided",
  );
  const unavailableLines = report.lines.filter(
    (line) => line.status === "pricing_unavailable",
  );

  return (
    <section aria-labelledby="pricing-transparency-heading" className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="savings">
              <FileCheck2 className="h-3 w-3" aria-hidden="true" />
              Registry: {PRICING_REGISTRY_VERSION}
            </Badge>
            <Badge variant="neutral">
              Verified: {PRICING_LAST_VERIFIED_DATE}
            </Badge>
            <Badge variant="neutral">Currency: USD ($)</Badge>
          </div>
          <CardTitle as="h2" id="pricing-transparency-heading" className="pt-1 text-base">
            Pricing Transparency, Sources &amp; Disclaimers
          </CardTitle>
          <CardDescription className="text-xs">
            Every published baseline rate traces to official provider
            documentation listed in{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-[11px] text-foreground">
              PRICING_SOURCES.md
            </code>
            .
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-2">
            {uniqueSources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-3 py-1 font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {src.label}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>

          {userOverrideLines.length > 0 ? (
            <div className="rounded-lg border border-assumption-border bg-assumption-bg p-3 text-assumption">
              <strong>User-provided overrides (unverified):</strong>{" "}
              {userOverrideLines.map((l) => l.workloadName).join(", ")} — custom
              USD rates supplied manually override registry defaults and are
              flagged unverified.
            </div>
          ) : null}

          {unavailableLines.length > 0 ? (
            <div className="rounded-lg border border-red-200 bg-danger-bg p-3 text-danger">
              <strong>Unavailable pricing (excluded from totals):</strong>{" "}
              {unavailableLines.map((l) => l.workloadName).join(", ")} — unknown
              models are never assumed to cost $0.
            </div>
          ) : null}

          <ul className="space-y-1.5 list-disc pl-5 leading-relaxed">
            {report.disclaimers.map((disclaimer, idx) => (
              <li key={idx}>{disclaimer}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
