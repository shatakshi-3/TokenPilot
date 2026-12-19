import { ClipboardList, Calculator, Lightbulb } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const STEPS = [
  {
    step: "01",
    icon: ClipboardList,
    title: "Describe your AI workload",
    description:
      "Add one or more workload lines — provider, model, monthly requests, average input/output tokens, task type, quality bar, repeated prompt prefix, and batch tolerance.",
  },
  {
    step: "02",
    icon: Calculator,
    title: "Analyze your current spending",
    description:
      "Our deterministic decimal-safe engine calculates baseline USD spend and tests each optimization lever in sequence without double-counting overlapping tokens.",
  },
  {
    step: "03",
    icon: Lightbulb,
    title: "Discover optimization opportunities",
    description:
      "Review top model alternatives, quality and latency trade-offs, implementation difficulty, and validation steps — then download, print, or share your report.",
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 border-b border-border bg-background py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            How It Works
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            From raw token counts to actionable decisions in three steps
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Designed so founders can read the bottom line in seconds and
            engineers can verify every formula and assumption underneath.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ step, icon: Icon, title, description }) => (
            <Card key={step} className="relative flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-muted text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    Step {step}
                  </span>
                </div>
                <CardTitle className="pt-3">{title}</CardTitle>
              </CardHeader>
              <CardContent className="flex-1">
                <CardDescription>{description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
