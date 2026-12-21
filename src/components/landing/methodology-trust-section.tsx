import Link from "next/link";
import { ArrowRight, FileCheck2, ShieldAlert, Scale } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PRICING_LAST_VERIFIED_DATE } from "@/lib/pricing/catalog";

export function MethodologyTrustSection() {
  return (
    <section
      id="methodology"
      className="scroll-mt-20 border-b border-border bg-background py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <Badge variant="savings" className="mb-4">
              Pricing verified: {PRICING_LAST_VERIFIED_DATE} · 6 providers · 18 models
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              Built for verification, not guesswork
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Actual AI invoices depend on your tokenizer, prompt lengths,
              retries, caching hit rate, batch turnaround tolerance, and
              provider terms. TokenPilot publishes its exact calculation order,
              flags unverified or custom pricing, and never assumes two models
              produce identical output quality.
            </p>
            <div className="mt-6">
              <Button asChild variant="outline">
                <Link href="/methodology">
                  Read Pricing Methodology
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid gap-4 lg:col-span-6">
            <div className="flex gap-4 rounded-xl border border-border bg-surface-muted p-5">
              <Scale className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Sequential non-double-counting pipeline
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Model downgrade or routing runs first. Prompt caching uses the
                  chosen model&apos;s rates. Batch discounts stack only when
                  provider compatibility is explicitly verified.
                </p>
              </div>
            </div>

            <div className="flex gap-4 rounded-xl border border-border bg-surface-muted p-5">
              <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-savings" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Source-backed USD pricing &amp; honest gaps
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Every published model price will link to an official pricing
                  page with its verification date. Unknown models are never
                  silently priced at $0.
                </p>
              </div>
            </div>

            <div className="flex gap-4 rounded-xl border border-border bg-surface-muted p-5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-assumption" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Clear assumption labeling
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Annual projections extrapolate monthly estimates linearly
                  (&times;12), and the illustrative 20% committed-capacity
                  scenario is always kept separate from core provider-native
                  savings.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
