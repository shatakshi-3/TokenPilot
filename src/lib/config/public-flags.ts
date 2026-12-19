import "server-only";
import { getServerEnv, isDatabaseConfigured } from "@/lib/config/env";

export interface PublicFeatureFlags {
  appMode: "prototype" | "production";
  currency: "USD";
  illustrativeCommittedScenarioEnabled: boolean;
  meterlineCtaEnabled: boolean;
  leadCaptureEnabled: boolean;
  transactionalEmailEnabled: boolean;
  aiIntakeEnabled: boolean;
  databaseConfigured: boolean;
  meterlineSavingsThresholdUsd: number;
  lowSavingsThresholdUsd: number;
  meterlineDiscountPct: number;
}

/**
 * Safe subset of configuration booleans & public thresholds suitable for UI props.
 * Never exposes secret keys, service role credentials, or internal URLs.
 */
export function getPublicFeatureFlags(): PublicFeatureFlags {
  const env = getServerEnv();

  return {
    appMode: env.NEXT_PUBLIC_APP_MODE,
    currency: "USD",
    illustrativeCommittedScenarioEnabled:
      env.ENABLE_ILLUSTRATIVE_COMMITTED_SCENARIO,
    meterlineCtaEnabled: env.ENABLE_METERLINE_CTA,
    leadCaptureEnabled: env.ENABLE_LEAD_CAPTURE,
    transactionalEmailEnabled: env.ENABLE_TRANSACTIONAL_EMAIL,
    aiIntakeEnabled: env.ENABLE_AI_INTAKE,
    databaseConfigured: isDatabaseConfigured(env),
    meterlineSavingsThresholdUsd: env.METERLINE_SAVINGS_THRESHOLD_USD,
    lowSavingsThresholdUsd: env.LOW_SAVINGS_THRESHOLD_USD,
    meterlineDiscountPct: env.METERLINE_DISCOUNT_PCT,
  };
}
