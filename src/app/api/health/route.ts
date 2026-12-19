import { NextResponse } from "next/server";
import { getPublicFeatureFlags } from "@/lib/config/public-flags";

export async function GET() {
  const flags = getPublicFeatureFlags();

  return NextResponse.json(
    {
      status: "ok",
      currency: flags.currency,
      appMode: flags.appMode,
      capabilities: {
        illustrativeCommittedScenario: flags.illustrativeCommittedScenarioEnabled,
        meterlinePromoCta: flags.meterlineCtaEnabled,
        leadCapture: flags.leadCaptureEnabled,
        transactionalEmail: flags.transactionalEmailEnabled,
        aiIntake: flags.aiIntakeEnabled,
        databaseConfigured: flags.databaseConfigured,
      },
    },
    { status: 200 },
  );
}
