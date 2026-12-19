import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description: "Privacy and data-handling notice for the TokenPilot prototype.",
};

export default function PrivacyPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
      <Button asChild variant="ghost" size="sm" className="mb-6 -ml-2">
        <Link href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </Link>
      </Button>

      <h1 className="text-3xl font-bold tracking-tight text-navy">
        Privacy Notice
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Last updated: 2026-12-19 (Non-commercial prototype)
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            No Lead Capture or Sales PII on This Prototype
          </h2>
          <p className="mt-2">
            This personal non-commercial prototype disables lead capture, email
            collection, and transactional email delivery. No marketing tracking
            scripts or paid analytics services are included.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-foreground">
            Client-Side Drafts &amp; Zero External AI Calls
          </h2>
          <p className="mt-2">
            Once the analyzer ships in Phase 3, workload drafts will stay in
            your browser&apos;s local storage so page refreshes do not lose
            work. TokenPilot uses zero paid external AI APIs and does not send
            private workload prompts to third-party LLM providers.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-foreground">
            Optional Saved &amp; Shared Reports (Phase 8)
          </h2>
          <p className="mt-2">
            When database-backed sharing is configured, public report links will
            use random non-sequential identifiers, strip any email, company
            name, and private notes, and return{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-xs text-foreground">
              noindex, nofollow
            </code>{" "}
            headers. Report ownership revocation uses a hashed high-entropy
            token held in an{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-xs text-foreground">
              HttpOnly
            </code>{" "}
            cookie rather than accounts or localStorage.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-foreground">Contact</h2>
          <p className="mt-2">
            No real contact address is configured for this non-commercial
            prototype.
          </p>
        </div>
      </div>
    </section>
  );
}
