import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQS = [
  {
    id: "data-stored",
    question: "Is my data stored?",
    answer:
      "Your workload draft stays in your browser (localStorage) so refreshing the page does not lose your work. Nothing is sent to a database unless you explicitly choose to save and share a report once database persistence is enabled. This non-commercial prototype disables lead capture and collects no emails, company names, or personal sales data.",
  },
  {
    id: "accuracy",
    question: "How accurate is this?",
    answer:
      "TokenPilot computes exact decimal arithmetic from published per-million-token USD pricing and your stated workload assumptions. However, outputs are estimates — not invoices. Actual bills depend on provider tokenizers, retries, tool overhead, cache TTL hit rates, and whether batch discounts apply to your specific model.",
  },
  {
    id: "account-required",
    question: "Do I need an account, email, or API key?",
    answer:
      "No. The analysis tool is free during the MVP, requires no login or email address, and never asks for your OpenAI, Anthropic, or other provider API keys. Core calculations run deterministically without any paid AI API.",
  },
  {
    id: "quality-equivalence",
    question: "Are cheaper models guaranteed to match my current model's quality?",
    answer:
      "No. Every downgrade and routing recommendation includes quality-tier eligibility guidance and trade-off caveats. Always validate a candidate model against your own representative prompt evaluation set before switching production traffic.",
  },
  {
    id: "committed-capacity",
    question: "What is the illustrative 20% committed-capacity scenario?",
    answer:
      "It is a separate, configurable what-if scenario showing what a flat 20% discount off list price would look like on top of optimized spend. It is strictly an illustrative assumption — not a guaranteed offer, price quote, or contract — and promotional CTAs are disabled in this non-commercial prototype.",
  },
];

export function FaqSection() {
  return (
    <section className="border-b border-border bg-surface-muted py-16 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            FAQ
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Common questions about TokenPilot
          </h2>
        </div>

        <div className="mt-8 rounded-xl border border-border bg-surface px-5 sm:px-6">
          <Accordion type="single" collapsible>
            {FAQS.map((faq) => (
              <AccordionItem key={faq.id} value={faq.id}>
                <AccordionTrigger>{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}
