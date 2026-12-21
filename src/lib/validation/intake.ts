import { z } from "zod";
import {
  MAX_MONTHLY_REQUESTS,
  MAX_TOKENS_PER_REQUEST,
  providerIdSchema,
  qualityRequirementSchema,
  taskCategorySchema,
} from "@/lib/validation/workload";

export const MAX_INTAKE_TEXT_LENGTH = 2000;
export const MIN_INTAKE_TEXT_LENGTH = 10;
export const MAX_EXTRACTED_LINES = 10;

export const INFERABLE_FIELDS = [
  "workloadName",
  "provider",
  "model",
  "monthlyRequests",
  "avgInputTokensPerRequest",
  "avgOutputTokensPerRequest",
  "taskCategory",
  "qualityRequirement",
  "repeatedPrefixPercentage",
  "batchEligiblePercentage",
  "latencySensitive",
] as const;

export const inferableFieldSchema = z.enum(INFERABLE_FIELDS);
export type InferableField = z.infer<typeof inferableFieldSchema>;

export const intakeRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(
      MIN_INTAKE_TEXT_LENGTH,
      `Please enter at least ${MIN_INTAKE_TEXT_LENGTH} characters describing your workload.`,
    )
    .max(
      MAX_INTAKE_TEXT_LENGTH,
      `Description must be ${MAX_INTAKE_TEXT_LENGTH.toLocaleString()} characters or fewer.`,
    ),
});

export const extractedWorkloadLineSchema = z.object({
  workloadName: z.string().trim().min(1).max(100),
  provider: providerIdSchema,
  modelHint: z.string().trim().min(1).max(100),
  monthlyRequests: z.number().int().min(0).max(MAX_MONTHLY_REQUESTS),
  avgInputTokensPerRequest: z.number().int().min(0).max(MAX_TOKENS_PER_REQUEST),
  avgOutputTokensPerRequest: z.number().int().min(0).max(MAX_TOKENS_PER_REQUEST),
  taskCategory: taskCategorySchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixPercentage: z.number().finite().min(0).max(100),
  batchEligiblePercentage: z.number().finite().min(0).max(100),
  latencySensitive: z.boolean(),
  inferredFields: z.array(inferableFieldSchema).max(INFERABLE_FIELDS.length),
  confidenceNote: z.string().trim().max(240).optional().default(""),
});

export const intakeExtractionResponseSchema = z.object({
  workloads: z.array(extractedWorkloadLineSchema).min(1).max(MAX_EXTRACTED_LINES),
  warnings: z.array(z.string().trim().max(240)).max(10).optional().default([]),
});

export type IntakeRequest = z.infer<typeof intakeRequestSchema>;
export type ExtractedWorkloadLine = z.infer<typeof extractedWorkloadLineSchema>;
export type IntakeExtractionResponse = z.infer<typeof intakeExtractionResponseSchema>;
