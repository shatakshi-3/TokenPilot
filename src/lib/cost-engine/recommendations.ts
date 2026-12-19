import { ZERO, toDecimal } from "@/lib/cost-engine/decimal";
import type { LineOptimizationResult, Recommendation } from "@/lib/cost-engine/types";

export function buildTopRecommendations(
  lines: ReadonlyArray<LineOptimizationResult>,
  limit = 3,
): Recommendation[] {
  const candidates: Array<Recommendation & { sortSavings: ReturnType<typeof toDecimal> }> = [];

  for (const line of lines) {
    if (line.status !== "calculated") continue;

    const modelSavings = toDecimal(line.pipeline.modelStepSavingsUsd);
    if (modelSavings.greaterThan(ZERO)) {
      const isRouting = line.pipeline.chosenStrategy === "routing";
      candidates.push({
        workloadId: line.workloadId,
        workloadName: line.workloadName,
        title: isRouting
          ? `Route simple traffic on ${line.workloadName}`
          : `Switch ${line.workloadName} to ${line.pipeline.targetModelName}`,
        action: isRouting
          ? `Route ~${Math.round(line.pipeline.routingEasyShare * 100)}% of simpler requests to ${line.pipeline.routingSmallModelName} and retain ${line.model} for complex turns.`
          : `Migrate from ${line.model} to ${line.pipeline.targetModelName}.`,
        rationale: isRouting
          ? "Reduces blended per-token cost while preserving your current model for harder requests."
          : "Meets your stated task quality requirement at a lower published USD per-token rate.",
        estimatedMonthlySavingsUsd: line.pipeline.modelStepSavingsUsd,
        difficulty: isRouting ? "high" : "medium",
        tradeOffs: isRouting
          ? "Requires a lightweight classifier or rule-based router and ongoing quality monitoring."
          : "Quality, formatting, and latency characteristics may differ from your current model.",
        validationStep:
          "Replay 100–300 representative production prompts and compare task accuracy, schema validity, and latency before full rollout.",
        sortSavings: modelSavings,
      });
    }

    const cacheSavings = toDecimal(line.pipeline.cacheStepSavingsUsd);
    if (cacheSavings.greaterThan(ZERO)) {
      candidates.push({
        workloadId: line.workloadId,
        workloadName: line.workloadName,
        title: `Enable prompt caching on ${line.workloadName}`,
        action: `Cache repeated prompt prefixes on ${line.pipeline.targetModelName}.`,
        rationale:
          "Avoids paying full input token rates repeatedly on identical system prompts or shared context.",
        estimatedMonthlySavingsUsd: line.pipeline.cacheStepSavingsUsd,
        difficulty: "low",
        tradeOffs:
          "Actual hit rate depends on exact prefix ordering, provider TTL expiration, and cache write pricing.",
        validationStep:
          "Move dynamic user variables after static instructions and measure actual cache-hit ratio in provider usage logs.",
        sortSavings: cacheSavings,
      });
    }

    const batchSavings = toDecimal(line.pipeline.batchStepSavingsUsd);
    if (batchSavings.greaterThan(ZERO)) {
      candidates.push({
        workloadId: line.workloadId,
        workloadName: line.workloadName,
        title: `Move eligible jobs on ${line.workloadName} to batch`,
        action: `Queue non-urgent requests through the provider's async batch endpoint on ${line.pipeline.targetModelName}.`,
        rationale:
          "Batch processing trades immediate completion for discounted per-token rates on latency-tolerant traffic.",
        estimatedMonthlySavingsUsd: line.pipeline.batchStepSavingsUsd,
        difficulty: "medium",
        tradeOffs:
          "Asynchronous turnaround windows (often up to 24 hours) make batch unsuitable for real-time UX.",
        validationStep:
          "Confirm SLA tolerance, implement retry handling for partial batch failures, and verify output ordering.",
        sortSavings: batchSavings,
      });
    }
  }

  return candidates
    .sort((a, b) => b.sortSavings.comparedTo(a.sortSavings))
    .slice(0, limit)
    .map(({ sortSavings: _ignored, ...rec }) => {
      void _ignored;
      return rec;
    });
}
