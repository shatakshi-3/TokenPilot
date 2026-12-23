import "server-only";
import { z } from "zod";

const booleanFlagSchema = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => value === "true");

const trueByDefaultFlagSchema = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => value !== "false");

const serverEnvSchema = z.object({
  NEXT_PUBLIC_APP_MODE: z
    .enum(["prototype", "production"])
    .optional()
    .default("prototype"),
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .url()
    .optional()
    .default("http://localhost:3000"),

  // Feature flags: safest non-commercial zero-cost defaults
  ENABLE_ILLUSTRATIVE_COMMITTED_SCENARIO: trueByDefaultFlagSchema,
  ENABLE_METERLINE_CTA: booleanFlagSchema,
  ENABLE_LEAD_CAPTURE: booleanFlagSchema,
  ENABLE_TRANSACTIONAL_EMAIL: booleanFlagSchema,
  ENABLE_AI_INTAKE: booleanFlagSchema,

  // Configurable thresholds & illustrative assumptions (USD exclusively)
  METERLINE_SAVINGS_THRESHOLD_USD: z.coerce
    .number()
    .finite()
    .nonnegative()
    .default(1000),
  LOW_SAVINGS_THRESHOLD_USD: z.coerce
    .number()
    .finite()
    .nonnegative()
    .default(50),
  METERLINE_DISCOUNT_PCT: z.coerce
    .number()
    .finite()
    .min(0)
    .max(90)
    .default(20),

  // Optional local dev-only Ollama config (external paid LLM budget is strictly $0)
  OLLAMA_BASE_URL: z.string().optional(),
  OLLAMA_MODEL: z.string().optional(),

  // Optional Supabase Free (Phase 8)
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),

  // Optional Brevo transactional email (server-only; disabled when ENABLE_TRANSACTIONAL_EMAIL=false)
  BREVO_API_KEY: z.string().min(1).optional(),
  BREVO_SENDER_EMAIL: z.string().email().optional(),
  BREVO_SENDER_NAME: z.string().trim().min(1).max(120).optional(),
  EMAIL_TEST_RECIPIENT: z.string().email().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

function sanitizeEmptyStrings(
  raw: Record<string, string | undefined>,
): Record<string, string | undefined> {
  const cleaned: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    cleaned[key] = value === "" ? undefined : value;
  }
  return cleaned;
}

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = serverEnvSchema.safeParse(
    sanitizeEmptyStrings(process.env),
  );
  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${parsed.error.issues
        .map((issue) => issue.path.join("."))
        .join(", ")}`,
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function isDatabaseConfigured(env: ServerEnv = getServerEnv()): boolean {
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY,
  );
}
