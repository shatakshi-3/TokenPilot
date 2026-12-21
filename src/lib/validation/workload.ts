import { z } from "zod";

export const MAX_WORKLOAD_LINES = 25;
export const MAX_MONTHLY_REQUESTS = 10_000_000_000;
export const MAX_TOKENS_PER_REQUEST = 2_000_000;
export const MAX_PRICE_PER_1M_USD = 10_000;

export const providerIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "custom",
]);

export const taskCategorySchema = z.enum([
  "chat",
  "classification/extraction",
  "summarisation",
  "code generation",
  "RAG/Q&A",
  "agentic/multi-step",
]);

export const qualityRequirementSchema = z.enum([
  "must stay frontier",
  "good enough is fine",
  "cheapest that works",
]);

const optionalPriceSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val === "" ? undefined : val))
  .refine(
    (val) => {
      if (val === undefined) return true;
      if (!/^\d+(\.\d{1,6})?$/.test(val)) return false;
      const num = Number(val);
      return Number.isFinite(num) && num >= 0 && num <= MAX_PRICE_PER_1M_USD;
    },
    {
      message: `Enter a valid non-negative USD price (max $${MAX_PRICE_PER_1M_USD}/1M, up to 6 decimals).`,
    },
  );

export const workloadLineSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    workloadName: z
      .string()
      .trim()
      .min(1, "Enter a workload name.")
      .max(100, "Workload name must be 100 characters or fewer."),
    provider: providerIdSchema,
    model: z
      .string()
      .trim()
      .min(1, "Select or enter a model.")
      .max(100, "Model name must be 100 characters or fewer."),
    monthlyRequests: z.coerce
      .number()
      .int("Monthly requests must be a whole number.")
      .min(0, "Monthly requests cannot be negative.")
      .max(
        MAX_MONTHLY_REQUESTS,
        `Monthly requests cannot exceed ${MAX_MONTHLY_REQUESTS.toLocaleString()}.`,
      ),
    avgInputTokensPerRequest: z.coerce
      .number()
      .int("Input tokens must be a whole number.")
      .min(0, "Input tokens cannot be negative.")
      .max(
        MAX_TOKENS_PER_REQUEST,
        `Input tokens cannot exceed ${MAX_TOKENS_PER_REQUEST.toLocaleString()}.`,
      ),
    avgOutputTokensPerRequest: z.coerce
      .number()
      .int("Output tokens must be a whole number.")
      .min(0, "Output tokens cannot be negative.")
      .max(
        MAX_TOKENS_PER_REQUEST,
        `Output tokens cannot exceed ${MAX_TOKENS_PER_REQUEST.toLocaleString()}.`,
      ),
    maxInputTokensPerRequest: z.coerce
      .number()
      .int("Max input tokens must be a whole number.")
      .min(0, "Max input tokens cannot be negative.")
      .max(
        MAX_TOKENS_PER_REQUEST,
        `Max input tokens cannot exceed ${MAX_TOKENS_PER_REQUEST.toLocaleString()}.`,
      )
      .optional(),
    longContextRequestSharePct: z.coerce
      .number()
      .finite("Enter a valid percentage.")
      .min(0, "Percentage must be between 0 and 100.")
      .max(100, "Percentage must be between 0 and 100.")
      .optional(),
    taskCategory: taskCategorySchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixPercentage: z.coerce
      .number()
      .finite("Enter a valid percentage.")
      .min(0, "Percentage must be between 0 and 100.")
      .max(100, "Percentage must be between 0 and 100."),
    batchEligiblePercentage: z.coerce
      .number()
      .finite("Enter a valid percentage.")
      .min(0, "Percentage must be between 0 and 100.")
      .max(100, "Percentage must be between 0 and 100."),
    latencySensitive: z.boolean(),
    customInputPricePer1M: optionalPriceSchema,
    customOutputPricePer1M: optionalPriceSchema,
    privateNotes: z
      .string()
      .max(500, "Notes must be 500 characters or fewer.")
      .optional()
      .default(""),
  })
  .superRefine((data, ctx) => {
    const hasIn = data.customInputPricePer1M !== undefined;
    const hasOut = data.customOutputPricePer1M !== undefined;
    if (hasIn !== hasOut) {
      ctx.addIssue({
        code: "custom",
        path: [hasIn ? "customOutputPricePer1M" : "customInputPricePer1M"],
        message: "Provide both custom input and output USD prices, or leave both blank.",
      });
    }
    if (data.provider === "custom" && (!hasIn || !hasOut)) {
      ctx.addIssue({
        code: "custom",
        path: ["customInputPricePer1M"],
        message:
          "Custom models require explicit input and output USD prices (never assumed to be $0).",
      });
    }
    if (
      data.maxInputTokensPerRequest !== undefined &&
      data.maxInputTokensPerRequest < data.avgInputTokensPerRequest
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maxInputTokensPerRequest"],
        message: "Max input tokens per request cannot be less than average input tokens.",
      });
    }
  });

export const workloadListSchema = z
  .array(workloadLineSchema)
  .min(1, "Add at least one workload line to analyze.")
  .max(MAX_WORKLOAD_LINES, `Maximum ${MAX_WORKLOAD_LINES} workload lines per report.`);

export type WorkloadLineInput = z.infer<typeof workloadLineSchema>;
export type WorkloadLineFormValues = z.input<typeof workloadLineSchema>;
