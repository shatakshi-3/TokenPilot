import Link from "next/link";
import { ArrowLeft, Database, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface UnavailableReportStateProps {
  reason: "not_found" | "database_unavailable";
}

export function UnavailableReportState({
  reason,
}: UnavailableReportStateProps) {
  const isDbDown = reason === "database_unavailable";

  return (
    <section className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <Card
        className="border-border bg-surface-muted"
        data-testid={`shared-report-${reason}`}
      >
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface">
            {isDbDown ? (
              <Database className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            ) : (
              <Lock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
          <CardTitle className="text-xl text-navy">
            {isDbDown
              ? "Report temporarily unavailable"
              : "Report unavailable or private"}
          </CardTitle>
          <CardDescription className="leading-relaxed">
            {isDbDown
              ? "Public report storage is currently offline or unconfigured in this environment. You can still run cost analyses and export Markdown or JSON locally."
              : "This link may be invalid, deleted, or set to private. TokenPilot never exposes private reports or confirms whether a private report exists."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isDbDown ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              If you saved this report privately in this browser, open it from{" "}
              <Link href="/results" className="font-medium text-primary underline">
                Results → Saved Reports → Load
              </Link>
              .
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/analyze">Run New Analysis</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/results">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Go to Results Dashboard
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
