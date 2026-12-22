import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResultsDashboard } from "@/components/dashboard/results-dashboard";
import { getPublicFeatureFlags } from "@/lib/config/public-flags";

export const metadata: Metadata = {
  title: "Results Dashboard",
  description:
    "Deterministic USD LLM cost breakdown, sequential optimization levers, model comparisons, and pricing transparency.",
};

export default function ResultsPage() {
  const flags = getPublicFeatureFlags();

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/analyze">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Workload Analyzer
        </Link>
      </Button>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          Cost Optimization Results
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Deterministic USD estimates calculated locally from your workload
          draft and verified provider pricing. Save private reports when
          Supabase is configured; public share pages and exports arrive in
          Phase 9.
        </p>
      </div>

      <ResultsDashboard flags={flags} />
    </section>
  );
}
