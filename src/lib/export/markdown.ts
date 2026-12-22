import {
  formatConservationEquation,
  formatTokenCount,
  formatUsdExact,
} from "@/lib/cost-engine/format";
import type { ExportableReportData } from "@/lib/export/types";

function escapeMdCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

/**
 * Deterministic Markdown report exporter.
 * Uses strictly sanitized ExportableReportData (never emits private notes, tokens, or hashes).
 */
export function generateReportMarkdown(data: ExportableReportData): string {
  const lines: string[] = [];
  const eq = formatConservationEquation(
    data.totals.baselineMonthlyCostUsd,
    data.totals.monthlySavingsUsd,
    data.totals.optimizedMonthlyCostUsd,
  );

  lines.push(`# TokenPilot Cost Optimization Report: ${data.title}`);
  lines.push("");
  lines.push(`- **Currency:** USD ($)`);
  lines.push(`- **Visibility:** ${data.isPublic ? "Public (sanitized snapshot)" : "Local / Private export"}`);
  lines.push(`- **Pricing Registry:** \`${data.pricingVersion}\` (verified ${data.pricingLastVerifiedDate})`);
  if (data.createdAt) {
    lines.push(`- **Saved At:** ${data.createdAt}`);
  }
  lines.push("");

  lines.push("## Executive Summary");
  lines.push("");
  lines.push(`| Metric | Estimated Value |`);
  lines.push(`| :--- | :--- |`);
  lines.push(`| Baseline monthly spend | ${formatUsdExact(data.totals.baselineMonthlyCostUsd)} |`);
  lines.push(`| Optimized monthly spend | ${formatUsdExact(data.totals.optimizedMonthlyCostUsd)} |`);
  lines.push(`| Estimated monthly savings | ${formatUsdExact(data.totals.monthlySavingsUsd)} (${data.totals.savingsPercentage}%) |`);
  lines.push(`| Estimated annual savings (×12 projection) | ${formatUsdExact(data.totals.annualSavingsUsd)} |`);
  lines.push(`| Conservation equation | \`${eq}\` |`);
  lines.push("");

  lines.push("## Sequential Optimization Levers (Non-Double-Counted)");
  lines.push("");
  lines.push(`- **Model Optimization (downgrade or routing):** ${formatUsdExact(data.leverContributions.modelOptimizationUsd)}/mo`);
  lines.push(`- **Prompt Caching:** ${formatUsdExact(data.leverContributions.promptCachingUsd)}/mo`);
  lines.push(`- **Batch Processing:** ${formatUsdExact(data.leverContributions.batchProcessingUsd)}/mo`);
  lines.push("");

  lines.push("### Separate Illustrative Committed-Capacity Scenario");
  lines.push("");
  lines.push(
    `> Illustrative ${data.totals.committedDiscountPct}% discount on top of core optimized spend: **${formatUsdExact(data.totals.committedScenarioMonthlyCostUsd)}/mo** (${formatUsdExact(data.totals.committedScenarioAdditionalSavingsUsd)}/mo additional illustrative savings). Excluded from core savings totals; eligibility and actual pricing must be confirmed.`,
  );
  lines.push("");

  lines.push("## Workloads");
  lines.push("");
  lines.push("| Workload | Model | Requests/mo | Avg In/Out | Baseline | Optimized | Savings | Strategy |");
  lines.push("| :--- | :--- | ---: | :--- | ---: | ---: | ---: | :--- |");
  for (const w of data.workloads) {
    const reqs = w.monthlyRequests.toLocaleString("en-US");
    const toks = `${formatTokenCount(w.avgInputTokensPerRequest)} / ${formatTokenCount(w.avgOutputTokensPerRequest)}`;
    const base =
      w.status === "pricing_unavailable"
        ? "Unavailable"
        : formatUsdExact(w.baselineMonthlyCostUsd);
    const opt =
      w.status === "pricing_unavailable"
        ? "Unavailable"
        : formatUsdExact(w.optimizedMonthlyCostUsd);
    const sav =
      w.status === "pricing_unavailable"
        ? "N/A"
        : formatUsdExact(w.monthlySavingsUsd);
    const statusFlag = w.recommendationQualified ? "" : " (qualified caveats)";
    lines.push(
      `| ${escapeMdCell(w.workloadName)} | \`${escapeMdCell(w.model)}\` | ${reqs} | ${toks} | ${base} | ${opt} | ${sav} | ${escapeMdCell(w.chosenStrategy)} → ${escapeMdCell(w.targetModelName)}${statusFlag} |`,
    );
  }
  lines.push("");

  const warnings = data.workloads.filter((w) => w.conditionalWarnings.length > 0);
  if (warnings.length > 0) {
    lines.push("### Conditional Pricing Warnings");
    lines.push("");
    for (const w of warnings) {
      for (const note of w.conditionalWarnings) {
        lines.push(`- **${w.workloadName}:** ${note}`);
      }
    }
    lines.push("");
  }

  if (data.topRecommendations.length > 0) {
    lines.push("## Top Recommendations");
    lines.push("");
    data.topRecommendations.forEach((rec, i) => {
      lines.push(
        `${i + 1}. **${rec.title}** (${rec.workloadName}) — est. **${formatUsdExact(rec.estimatedMonthlySavingsUsd)}/mo**, difficulty: ${rec.difficulty}`,
      );
      lines.push(`   - *Why:* ${rec.rationale}`);
      lines.push(`   - *Trade-offs:* ${rec.tradeOffs}`);
      lines.push(`   - *Validation:* ${rec.validationStep}`);
    });
    lines.push("");
  }

  lines.push("## Disclaimers & Assumptions");
  lines.push("");
  for (const disclaimer of data.disclaimers) {
    lines.push(`- ${disclaimer}`);
  }
  lines.push("");

  return lines.join("\n");
}

/** Concise plain-text summary for Copy Summary clipboard button. */
export function generateReportSummaryText(data: ExportableReportData): string {
  const eq = formatConservationEquation(
    data.totals.baselineMonthlyCostUsd,
    data.totals.monthlySavingsUsd,
    data.totals.optimizedMonthlyCostUsd,
  );
  return [
    `TokenPilot — ${data.title}`,
    `Baseline: ${formatUsdExact(data.totals.baselineMonthlyCostUsd)}/mo`,
    `Optimized: ${formatUsdExact(data.totals.optimizedMonthlyCostUsd)}/mo`,
    `Estimated Savings: ${formatUsdExact(data.totals.monthlySavingsUsd)}/mo (${data.totals.savingsPercentage}%) | ${formatUsdExact(data.totals.annualSavingsUsd)}/yr projection`,
    `Conservation: ${eq}`,
    `Pricing Registry: ${data.pricingVersion} (verified ${data.pricingLastVerifiedDate})`,
    `Note: Deterministic USD estimate based on input assumptions — not an invoice or guarantee.`,
  ].join("\n");
}
