import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkloadWorkspace } from "@/components/analyzer/workload-workspace";
import { getPublicFeatureFlags } from "@/lib/config/public-flags";

export const metadata: Metadata = {
  title: "Workload Analyzer",
  description:
    "Add and review your AI/LLM workloads in USD with strict validation and automatic browser draft persistence.",
};

export default function AnalyzePage() {
  const flags = getPublicFeatureFlags();

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </Link>
      </Button>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          Workload Analyzer
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Describe one or more AI workloads to calculate deterministic USD
          spending estimates. Optional local Ollama plain-English extraction is
          available only during local development when enabled.
        </p>
      </div>

      <WorkloadWorkspace aiIntakeEnabled={flags.aiIntakeEnabled} />
    </section>
  );
}
