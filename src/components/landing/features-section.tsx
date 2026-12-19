import {
  Activity,
  GitCompareArrows,
  DatabaseZap,
  Clock,
  Route,
  TrendingDown,
  Share2,
} from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    icon: Activity,
    title: "AI workload analysis",
    description:
      "Break spend down across multiple workloads, providers, and models to spot exactly where your monthly bill concentrates.",
  },
  {
    icon: GitCompareArrows,
    title: "Model cost comparison",
    description:
      "Compare flagship, mid-tier, and small models across six or more providers using quality-tier eligibility instead of blind price sorting.",
  },
  {
    icon: DatabaseZap,
    title: "Prompt caching opportunities",
    description:
      "Estimate savings on repeated system prompts and shared prefixes while accounting for minimum token thresholds and cache write vs. read rates.",
  },
  {
    icon: Clock,
    title: "Batch processing opportunities",
    description:
      "Apply async batch discounts only to latency-tolerant workloads and only where provider/model compatibility is verified.",
  },
  {
    icon: Route,
    title: "Model routing",
    description:
      "Evaluate sending simpler requests to smaller models while keeping complex requests on your current model, with explicit configurable splits.",
  },
  {
    icon: TrendingDown,
    title: "Savings projections",
    description:
      "See monthly and annualized USD projections across separate non-overlapping scenarios — plus an optional clearly labeled illustrative 20% committed-capacity view.",
  },
  {
    icon: Share2,
    title: "Shareable reports",
    description:
      "Download Markdown or JSON summaries, print cleanly, or generate a PII-stripped public link when database persistence is configured.",
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-20 border-b border-border bg-surface-muted py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Capabilities
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Every major LLM cost lever, modeled cleanly
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            No inflated totals, no hidden multipliers. Each strategy is
            calculated independently and combined in strict sequence.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <Card key={title} className="bg-surface">
              <CardHeader>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-primary">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <CardTitle className="pt-2">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
