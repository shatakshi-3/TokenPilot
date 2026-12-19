import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardPreview } from "@/components/landing/dashboard-preview";

export function HeroSection() {
  return (
    <section
      id="about"
      className="relative overflow-hidden border-b border-border bg-gradient-to-b from-surface-muted via-background to-background"
    >
      <div className="mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-24">
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="primary" className="mb-5">
            Free MVP · Deterministic USD Cost Analysis
          </Badge>

          <h1 className="text-4xl font-bold tracking-tight text-navy sm:text-5xl lg:text-6xl">
            Stop Overpaying for AI.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Analyze your LLM usage, discover smarter model choices, and uncover
            defensible opportunities to reduce AI infrastructure costs.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/analyze">
                Analyze My AI Costs
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="#how-it-works">
                See How It Works
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <ul
            aria-label="Key product assurances"
            className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground"
          >
            <li className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-savings" aria-hidden="true" />
              No account or email required
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-savings" aria-hidden="true" />
              Zero paid AI APIs
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-savings" aria-hidden="true" />
              Transparent sequential math
            </li>
          </ul>
        </div>

        <div className="mt-12 sm:mt-16">
          <DashboardPreview />
        </div>
      </div>
    </section>
  );
}
