import Link from "next/link";
import { Logo } from "@/components/layout/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface-muted">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
              Deterministic AI/LLM cost optimization analysis in USD. Built to
              help founders and engineering teams understand token spend and
              evaluate trade-offs transparently — free to use, with zero paid AI
              APIs.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Product
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/#how-it-works" className="hover:text-foreground">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-foreground">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/methodology" className="hover:text-foreground">
                  Methodology
                </Link>
              </li>
              <li>
                <Link href="/analyze" className="hover:text-foreground">
                  Workload Analyzer
                </Link>
              </li>
              <li>
                <Link href="/results" className="hover:text-foreground">
                  Results Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Project & Legal
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/#about" className="hover:text-foreground">
                  About
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-foreground">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-foreground">
                  Terms
                </Link>
              </li>
              <li>
                <span className="text-xs text-muted-foreground/80">
                  Contact: not configured (prototype)
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            TokenPilot · Personal non-commercial prototype (USD pricing only).
          </p>
          <p>
            Estimates depend on input assumptions and published provider rates.
          </p>
        </div>
      </div>
    </footer>
  );
}
