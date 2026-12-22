import { z } from "zod";
import { PUBLIC_ID_REGEX } from "@/lib/security/manage-token";
import { workloadListSchema } from "@/lib/validation/workload";

export const MAX_REPORT_BODY_BYTES = 128_000;

export const publicIdSchema = z
  .string()
  .regex(PUBLIC_ID_REGEX, "Invalid report identifier format.");

export const reportTitleSchema = z
  .string()
  .trim()
  .min(1, "Enter a report title.")
  .max(120, "Report title must be 120 characters or fewer.");

export const safeEngineOptionsSchema = z
  .object({
    cacheWriteFraction: z.number().finite().min(0).max(1).optional(),
    committedDiscountPct: z.number().finite().min(0).max(90).optional(),
    deepseekScheduleMode: z.enum(["conservative-peak", "off-peak"]).optional(),
    executionTimestampUtc: z
      .string()
      .datetime({ offset: true })
      .optional(),
    workloadExecutionPattern: z
      .enum(["single-timestamp", "recurring", "mixed", "unknown"])
      .optional(),
    mistralRegionalEndpoint: z
      .union([z.boolean(), z.literal("unconfirmed")])
      .optional(),
  })
  .strict();

/**
 * Explicitly strips any client-supplied totals, owner IDs, user IDs, or token hashes.
 * Only raw workload inputs and validated metadata enter server-side recalculation.
 */
export const createReportRequestSchema = z.object({
  title: reportTitleSchema.optional().default("LLM Cost Analysis"),
  isPublic: z.boolean().optional().default(false),
  workloads: workloadListSchema,
  engineOptions: safeEngineOptionsSchema.optional(),
});

export const updateReportRequestSchema = z
  .object({
    title: reportTitleSchema.optional(),
    isPublic: z.boolean().optional(),
  })
  .refine((val) => val.title !== undefined || val.isPublic !== undefined, {
    message: "Provide at least one field to update (title or isPublic).",
  });

/** Non-secret client index entry stored in localStorage (NEVER holds manage tokens or notes). */
export const savedReportIndexEntrySchema = z.object({
  publicId: publicIdSchema,
  title: reportTitleSchema,
  isPublic: z.boolean(),
  createdAt: z.string().min(1).max(64),
});

export const savedReportIndexSchema = z
  .array(savedReportIndexEntrySchema)
  .max(50);

export type CreateReportRequest = z.infer<typeof createReportRequestSchema>;
export type UpdateReportRequest = z.infer<typeof updateReportRequestSchema>;
export type SavedReportIndexEntry = z.infer<typeof savedReportIndexEntrySchema>;
