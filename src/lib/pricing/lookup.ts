import type { ModelPricingEntry, ProviderId, TaskCategory, QualityRequirement } from "@/lib/pricing/types";

/**
 * Look up a model entry by canonical id or (provider + modelName).
 * Never synthesizes a $0 price for unknown models.
 */
export function findModelEntry(
  registry: ReadonlyArray<ModelPricingEntry>,
  provider: ProviderId,
  model: string,
): ModelPricingEntry | null {
  const normalizedModel = model.trim().toLowerCase();
  return (
    registry.find(
      (entry) =>
        entry.id.toLowerCase() === normalizedModel ||
        (entry.provider === provider &&
          entry.modelName.trim().toLowerCase() === normalizedModel),
    ) ?? null
  );
}

/**
 * Determine whether a candidate model meets the stated quality requirement
 * for a given task type. Returns false when task quality tier is missing/unverified.
 */
export function isModelQualityEligible(
  entry: ModelPricingEntry,
  task: TaskCategory,
  requirement: QualityRequirement,
): boolean {
  if (!entry.supportedTasks.includes(task)) return false;

  const tier = entry.taskQualityTier[task];
  if (!tier) return false;

  if (requirement === "must stay frontier") {
    return tier === "frontier";
  }
  if (requirement === "good enough is fine") {
    return tier === "frontier" || tier === "balanced";
  }
  return true;
}

/**
 * Returns true strictly when a model entry has usable USD input/output pricing.
 * Unavailable entries are never treated as $0.
 */
export function hasUsablePricing(entry: ModelPricingEntry | null): entry is ModelPricingEntry & {
  inputPricePer1M: string;
  outputPricePer1M: string;
} {
  return Boolean(
    entry &&
      entry.dataStatus !== "unavailable" &&
      entry.inputPricePer1M !== null &&
      entry.outputPricePer1M !== null,
  );
}
