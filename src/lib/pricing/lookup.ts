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

const NON_NEGATIVE_DECIMAL_PATTERN = /^\d+(\.\d+)?$/;

/**
 * Returns true strictly when a model entry has usable, valid non-negative USD
 * input/output pricing strings. Unavailable or malformed entries are never treated as $0.
 */
export function hasUsablePricing(entry: ModelPricingEntry | null): entry is ModelPricingEntry & {
  inputPricePer1M: string;
  outputPricePer1M: string;
} {
  return Boolean(
    entry &&
      entry.dataStatus !== "unavailable" &&
      entry.inputPricePer1M !== null &&
      entry.outputPricePer1M !== null &&
      NON_NEGATIVE_DECIMAL_PATTERN.test(entry.inputPricePer1M) &&
      NON_NEGATIVE_DECIMAL_PATTERN.test(entry.outputPricePer1M),
  );
}
