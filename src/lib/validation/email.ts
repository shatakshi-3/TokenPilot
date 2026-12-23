import { z } from "zod";

export const MAX_EMAIL_BODY_BYTES = 2_048;

export const sendReportEmailRequestSchema = z.object({
  recipientEmail: z
    .string()
    .trim()
    .min(5, "Please enter a valid recipient email address.")
    .max(254, "Recipient email address is too long.")
    .refine(
      (value) => !/[\r\n\0]/.test(value),
      "Recipient email contains invalid control characters.",
    )
    .pipe(z.string().email("Please enter a valid recipient email address.")),
});

export type SendReportEmailRequest = z.infer<typeof sendReportEmailRequestSchema>;
