import { AlertCircle, ArrowDownRight, Layers, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * Custom illustrative SaaS dashboard preview built strictly for layout demonstration.
 * Explicitly labeled "Illustrative example" so no visitor mistakes sample figures for customer results.
 */
export function DashboardPreview() {
  return (
    <div
      className="relative mx-auto w-full max-w-4xl rounded-2xl border border-border-strong bg-surface p-4 shadow-[0_18px_48px_-16px_rgba(15,23,42,0.14)] sm:p-6"
      aria-label="Illustrative TokenPilot cost breakdown preview"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200" aria-hidden="true" />
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            tokenpilot / sample-analysis (USD)
          </span>
        </div>
        <Badge variant="assumption">
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
          Illustrative example · not live data
        </Badge>
      </div>

      {/* KPI Preview Row */}
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface-muted p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Baseline monthly spend
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            $4,200
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            2 sample workloads
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface-muted p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Sequential optimized spend
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-primary tabular-nums">
            $1,680
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            No double-counted levers
          </p>
        </div>

        <div className="rounded-xl border border-savings-border bg-savings-bg p-4">
          <p className="text-xs font-medium text-savings">
            Projected annual savings
          </p>
          <p className="mt-1 flex items-baseline gap-1.5 font-mono text-2xl font-semibold tracking-tight text-savings tabular-nums">
            $30,240
            <span className="inline-flex items-center text-xs font-medium">
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              60%
            </span>
          </p>
          <p className="mt-1 text-xs text-savings/90">
            Example projection only
          </p>
        </div>
      </div>

      {/* Sample Lever Contribution Bars */}
      <div className="mt-5 rounded-xl border border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Sequential lever pipeline (illustrative split)
          </p>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            $4,200 → $1,680 / mo
          </span>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-foreground">
                1. Model downgrade / routing
              </span>
              <span className="font-mono text-savings tabular-nums">
                −$1,470 / mo
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-[58%] rounded-full bg-primary" />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-foreground">
                2. Prompt caching (active model)
              </span>
              <span className="font-mono text-savings tabular-nums">
                −$735 / mo
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-[29%] rounded-full bg-emerald-600" />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-foreground">
                3. Batch discount (compatible residual only)
              </span>
              <span className="font-mono text-savings tabular-nums">
                −$315 / mo
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-[13%] rounded-full bg-sky-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Footer disclaimer inside preview */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-savings" aria-hidden="true" />
          Deterministic decimal math — zero LLM guesswork
        </span>
        <span className="text-[11px]">
          Illustrative preview · analyzer uses verified USD pricing (2026-12-21)
        </span>
      </div>
    </div>
  );
}
