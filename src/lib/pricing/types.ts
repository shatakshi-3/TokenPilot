export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq"
  | "custom";

export type ModelTier = "flagship" | "mid" | "small";

export type TaskCategory =
  | "chat"
  | "classification/extraction"
  | "summarisation"
  | "code generation"
  | "RAG/Q&A"
  | "agentic/multi-step";

export type QualityRequirement =
  | "must stay frontier"
  | "good enough is fine"
  | "cheapest that works";

export type QualityTier = "frontier" | "balanced" | "budget";

export type DataStatus = "verified" | "illustrative" | "unavailable";

export interface PromptCachePricing {
  supported: boolean;
  /** USD per 1M tokens for writing/creating a cache entry (null if implicit / same as input) */
  writePricePer1M: string | null;
  /** USD per 1M tokens for reading cached input tokens */
  readPricePer1M: string;
  /** Minimum prompt tokens required to qualify for caching */
  minCacheableTokens: number;
  note: string;
  sourceUrl: string;
  verifiedAt: string; // YYYY-MM-DD
}

export interface BatchPricing {
  supported: boolean;
  /** Explicit batch input/output USD prices per 1M tokens OR discountFraction */
  inputPricePer1M?: string;
  outputPricePer1M?: string;
  discountFraction?: string;
  /**
   * Provider/model-specific compatibility gate:
   * - true: official docs explicitly verify caching + batch stack
   * - false: official docs forbid stacking
   * - 'unverified': stacking not verified → engine MUST claim $0 stacked savings
   */
  stackableWithPromptCaching: boolean | "unverified";
  stackingSourceUrl?: string;
  turnaroundNote: string;
  sourceUrl: string;
  verifiedAt: string; // YYYY-MM-DD
}

export interface ConditionalPricingMetadata {
  /** Input tokens per request above which long-context pricing surcharges apply */
  longContextThresholdTokens?: number;
  /** Published multiplier applied to input (and cache) rates above threshold (e.g. "2" or "5") */
  longContextInputMultiplier?: string;
  /** Published multiplier applied to output rates above threshold (e.g. "1.5" or "5") */
  longContextOutputMultiplier?: string;
  longContextNote?: string;
  /** Explicit context-cache hourly storage fee caveat (not modeled per-request) */
  cacheStorageFeeHourlyNote?: string;
  /** Regional endpoint surcharge caveat (e.g. Mistral EU/global +10%) */
  regionalPremiumNote?: string;
  /** True if this catalog entry represents a restricted off-peak pricing window */
  requiresOffPeakSchedule?: boolean;
}

export interface ModelPricingEntry {
  id: string;
  /** Exact provider API model identifier (e.g., "claude-opus-5-5", "mistral-large-4-0") */
  apiModelId: string;
  provider: ProviderId;
  providerLabel: string;
  modelName: string;
  tier: ModelTier;
  currency: "USD";
  /** Decimal strings to eliminate floating-point drift; null ONLY when unavailable */
  inputPricePer1M: string | null;
  outputPricePer1M: string | null;
  contextWindowTokens: number | null;
  latencyCategory: "fast" | "medium" | "slow" | "unknown";
  promptCaching: PromptCachePricing | null;
  batchPricing: BatchPricing | null;
  conditionalPricing?: ConditionalPricingMetadata;
  supportedTasks: TaskCategory[];
  /** Per-task quality tier mapping (synced with MODEL_TIERS.md once verified in Phase 5) */
  taskQualityTier: Partial<Record<TaskCategory, QualityTier>>;
  dataStatus: DataStatus;
  pricingSourceUrl: string | null;
  verifiedAt: string | null; // YYYY-MM-DD
  notes?: string;
}

export const PROVIDER_OPTIONS: ReadonlyArray<{ id: ProviderId; label: string }> = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "google", label: "Google (Gemini)" },
  { id: "mistral", label: "Mistral" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "groq", label: "Groq (Hosted Open-Weight)" },
  { id: "custom", label: "Custom / Unlisted Provider" },
];

export const TASK_CATEGORY_OPTIONS: ReadonlyArray<{
  value: TaskCategory;
  label: string;
  description: string;
}> = [
  {
    value: "chat",
    label: "Chat & Support",
    description: "Interactive conversational turns and customer support",
  },
  {
    value: "classification/extraction",
    label: "Classification / Extraction",
    description: "Tagging, routing, sentiment, JSON field extraction",
  },
  {
    value: "summarisation",
    label: "Summarisation",
    description: "Digesting tickets, docs, emails, or transcripts",
  },
  {
    value: "code generation",
    label: "Code Generation",
    description: "Writing, reviewing, or refactoring source code",
  },
  {
    value: "RAG/Q&A",
    label: "RAG / Q&A",
    description: "Grounded question answering over retrieved context",
  },
  {
    value: "agentic/multi-step",
    label: "Agentic / Multi-step",
    description: "Tool calling, planning, and multi-turn workflows",
  },
];

export const QUALITY_REQUIREMENT_OPTIONS: ReadonlyArray<{
  value: QualityRequirement;
  label: string;
  description: string;
}> = [
  {
    value: "must stay frontier",
    label: "Must stay frontier",
    description: "Keep only frontier-tier models for maximum quality & reasoning",
  },
  {
    value: "good enough is fine",
    label: "Good enough is fine",
    description: "Eligible for balanced mid-tier or frontier alternatives",
  },
  {
    value: "cheapest that works",
    label: "Cheapest that works",
    description: "Eligible for budget, balanced, or frontier options ordered by cost",
  },
];
