import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MODEL_CATALOG,
  PRICING_LAST_VERIFIED_DATE,
  PRICING_REGISTRY_VERSION,
} from "@/lib/pricing/catalog";

export const metadata: Metadata = {
  title: "Pricing Methodology",
  description:
    "How TokenPilot calculates deterministic LLM costs in USD without double-counting optimization levers.",
};

export default function MethodologyPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
      <Button asChild variant="ghost" size="sm" className="mb-6 -ml-2">
        <Link href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </Link>
      </Button>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">Currency: USD ($)</Badge>
        <Badge variant="savings">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Verified {PRICING_LAST_VERIFIED_DATE} ({PRICING_REGISTRY_VERSION})
        </Badge>
      </div>

      <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
        Pricing &amp; Calculation Methodology
      </h1>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">
        TokenPilot uses pure, deterministic decimal arithmetic (`decimal.js`) —
        never an LLM — to model monthly and annualized LLM API spending in USD.
      </p>

      <div className="mt-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>1. Baseline Cost Formula</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p className="font-mono text-xs text-foreground sm:text-sm">
              monthly_input_tokens = monthly_requests &times; avg_input_tokens
            </p>
            <p className="font-mono text-xs text-foreground sm:text-sm">
              monthly_output_tokens = monthly_requests &times; avg_output_tokens
            </p>
            <p className="font-mono text-xs text-foreground sm:text-sm">
              baseline_usd = (input_tokens / 1,000,000) &times; P_in + (output_tokens / 1,000,000) &times; P_out
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Sequential Non-Double-Counting Pipeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              Optimization levers overlap if added blindly. TokenPilot applies
              them strictly in sequence so combined savings never exceed 100%:
            </p>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <strong className="text-foreground">Model strategy:</strong>{" "}
                Compares keeping the current model, downgrading to the cheapest
                quality-eligible alternative, or routing easy requests to a
                smaller model (mutually exclusive per workload line).
              </li>
              <li>
                <strong className="text-foreground">Prompt caching:</strong>{" "}
                Evaluates real provider cache write and read pricing on the
                active model(s) selected in step 1, honoring minimum cacheable
                token thresholds.
              </li>
              <li>
                <strong className="text-foreground">Batch processing:</strong>{" "}
                Applies only to latency-tolerant traffic. Stacking with prompt
                caching is allowed <em>only</em> where provider/model
                compatibility is explicitly verified; otherwise no stacked
                savings are claimed and the single cheaper lever is selected.
              </li>
              <li>
                <strong className="text-foreground">
                  Committed capacity (illustrative):
                </strong>{" "}
                Shows a flat 20% off list price scenario separately on top of
                optimized spend, explicitly labeled as an unverified assumption.
              </li>
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Source Verification &amp; Limitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              TokenPilot currently tracks{" "}
              <strong className="text-foreground">{MODEL_CATALOG.length} models</strong>{" "}
              across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral,
              DeepSeek, and Groq hosted open-weight), verified on{" "}
              <strong className="text-foreground">{PRICING_LAST_VERIFIED_DATE}</strong>{" "}
              with official URLs documented in{" "}
              <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                PRICING_SOURCES.md
              </code>{" "}
              and quality tiers documented in{" "}
              <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                MODEL_TIERS.md
              </code>
              .
            </p>
            <p>
              Models without verified pricing are never assumed to cost $0.
              Estimates do not guarantee invoice amounts or model quality
              equivalence.
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
