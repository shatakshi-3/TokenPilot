import type { ModelPricingEntry, TaskCategory } from "@/lib/pricing/types";

const ALL_TASKS: TaskCategory[] = [
  "chat",
  "classification/extraction",
  "summarisation",
  "code generation",
  "RAG/Q&A",
  "agentic/multi-step",
];

/**
 * Phase 3 Model Catalog Placeholder (6 Providers × 3 Tiers = 18 Models).
 *
 * IMPORTANT INTEGRITY RULE:
 * Official pricing verification, cache write/read rates, batch stacking rules,
 * and benchmark-backed MODEL_TIERS.md placements are scheduled for Phase 5.
 * Until verified directly against official provider pages, every entry here is
 * intentionally marked `dataStatus: 'unavailable'` with `null` prices so NO
 * fabricated prices, capabilities, or savings are ever emitted.
 */
export const PRICING_REGISTRY_VERSION = "phase3-unverified-catalog";

function pendingEntry(
  provider: ModelPricingEntry["provider"],
  providerLabel: string,
  slug: string,
  modelName: string,
  tier: ModelPricingEntry["tier"],
): ModelPricingEntry {
  return {
    id: `${provider}/${slug}`,
    provider,
    providerLabel,
    modelName,
    tier,
    currency: "USD",
    inputPricePer1M: null,
    outputPricePer1M: null,
    contextWindowTokens: null,
    latencyCategory: "unknown",
    promptCaching: null,
    batchPricing: null,
    supportedTasks: ALL_TASKS,
    taskQualityTier: {},
    dataStatus: "unavailable",
    pricingSourceUrl: null,
    verifiedAt: null,
    notes: "Pricing and quality-tier evidence pending Phase 5 official verification.",
  };
}

export const MODEL_CATALOG: ReadonlyArray<ModelPricingEntry> = [
  // OpenAI (3 tiers)
  pendingEntry("openai", "OpenAI", "flagship-pending", "OpenAI Flagship (Pending Phase 5)", "flagship"),
  pendingEntry("openai", "OpenAI", "mid-pending", "OpenAI Mid-Tier (Pending Phase 5)", "mid"),
  pendingEntry("openai", "OpenAI", "small-pending", "OpenAI Small (Pending Phase 5)", "small"),

  // Anthropic (3 tiers)
  pendingEntry("anthropic", "Anthropic", "flagship-pending", "Anthropic Flagship (Pending Phase 5)", "flagship"),
  pendingEntry("anthropic", "Anthropic", "mid-pending", "Anthropic Mid-Tier (Pending Phase 5)", "mid"),
  pendingEntry("anthropic", "Anthropic", "small-pending", "Anthropic Small (Pending Phase 5)", "small"),

  // Google Gemini (3 tiers)
  pendingEntry("google", "Google (Gemini)", "flagship-pending", "Gemini Flagship (Pending Phase 5)", "flagship"),
  pendingEntry("google", "Google (Gemini)", "mid-pending", "Gemini Mid-Tier (Pending Phase 5)", "mid"),
  pendingEntry("google", "Google (Gemini)", "small-pending", "Gemini Small (Pending Phase 5)", "small"),

  // Mistral (3 tiers)
  pendingEntry("mistral", "Mistral", "flagship-pending", "Mistral Flagship (Pending Phase 5)", "flagship"),
  pendingEntry("mistral", "Mistral", "mid-pending", "Mistral Mid-Tier (Pending Phase 5)", "mid"),
  pendingEntry("mistral", "Mistral", "small-pending", "Mistral Small (Pending Phase 5)", "small"),

  // DeepSeek (3 tiers)
  pendingEntry("deepseek", "DeepSeek", "flagship-pending", "DeepSeek Flagship (Pending Phase 5)", "flagship"),
  pendingEntry("deepseek", "DeepSeek", "mid-pending", "DeepSeek Mid-Tier (Pending Phase 5)", "mid"),
  pendingEntry("deepseek", "DeepSeek", "small-pending", "DeepSeek Small (Pending Phase 5)", "small"),

  // Groq hosted open-weight (3 tiers)
  pendingEntry("groq", "Groq (Hosted Open-Weight)", "flagship-pending", "Hosted Open-Weight Flagship (Pending Phase 5)", "flagship"),
  pendingEntry("groq", "Groq (Hosted Open-Weight)", "mid-pending", "Hosted Open-Weight Mid-Tier (Pending Phase 5)", "mid"),
  pendingEntry("groq", "Groq (Hosted Open-Weight)", "small-pending", "Hosted Open-Weight Small (Pending Phase 5)", "small"),
];
