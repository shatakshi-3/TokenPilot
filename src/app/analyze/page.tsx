import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Wrench, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Workload Analyzer",
  description:
    "Multi-line LLM workload input and deterministic cost analysis workspace (scheduled for Phases 3–7).",
};

const UPCOMING_PHASES = [
  "Phase 3 — Multi-line Workload Analyzer form, validation, CRUD, and localStorage reload persistence",
  "Phase 4 — Optional local Ollama plain-English extraction with editable confirmation and fallback",
  "Phase 5 — Official USD pricing registry covering at least 6 providers × 3 tiers (≥18 models)",
  "Phase 6 — Deterministic Decimal.js cost engine and Vitest unit tests (zero AI in math)",
  "Phase 7 — Results dashboard with Recharts, top 3 alternatives, and honest savings states",
];

export default function AnalyzePage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
      <Button asChild variant="ghost" size="sm" className="mb-6 -ml-2">
        <Link href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </Link>
      </Button>

      <Card className="border-border-strong">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              <Wrench className="h-3 w-3" aria-hidden="true" />
              Phase 2 Foundation Complete
            </Badge>
            <Badge variant="neutral">Analyzer arrives in Phase 3</Badge>
          </div>
          <CardTitle className="pt-2 text-2xl">
            Workload Analyzer Workspace
          </CardTitle>
          <CardDescription>
            This route is scaffolded cleanly as part of the Phase 2 application
            foundation. No cost engine, mock calculation, or database logic is
            wired yet — keeping every phase honest and strictly scoped.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <h2 className="text-sm font-semibold text-foreground">
            Next scheduled milestones
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
            {UPCOMING_PHASES.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href="/methodology">Review Pricing Methodology</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/">Return to Landing Page</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
