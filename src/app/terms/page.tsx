import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Terms & Prototype Disclaimer",
  description:
    "Non-commercial prototype terms and estimate disclaimers for TokenPilot.",
};

export default function TermsPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
      <Button asChild variant="ghost" size="sm" className="mb-6 -ml-2">
        <Link href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </Link>
      </Button>

      <h1 className="text-3xl font-bold tracking-tight text-navy">
        Terms &amp; Prototype Notice
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Last updated: 2026-12-19 (Personal non-commercial prototype)
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Non-Commercial Demonstration Scope
          </h2>
          <p className="mt-2">
            TokenPilot is operated here strictly as a personal, non-commercial
            learning and demonstration prototype. Promotional commercial CTAs,
            lead capture, and sales conversion flows are disabled on Vercel
            Hobby deployment.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-foreground">
            No Financial or Quality Guarantees
          </h2>
          <p className="mt-2">
            Cost breakdowns, savings projections, and the illustrative 20%
            committed-capacity scenario are informational estimates only. They
            do not represent binding quotes, contractual terms, SLA commitments,
            or guarantees of model output equivalence.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-foreground">
            No Warranty
          </h2>
          <p className="mt-2">
            The software is provided &ldquo;as is&rdquo; without warranty of any
            kind. Always validate pricing against official provider billing
            pages and test candidate models on your own evaluation datasets.
          </p>
        </div>
      </div>
    </section>
  );
}
