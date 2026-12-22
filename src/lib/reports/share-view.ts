import "server-only";
import type { Metadata } from "next";
import {
  formatConservationEquation,
  formatUsd,
  formatUsdExact,
} from "@/lib/cost-engine/format";
import {
  DatabaseUnavailableError,
  getPublicReportOnly,
  type ReportsDbClient,
} from "@/lib/db/reports-repo";
import type { PublicReportDto } from "@/lib/reports/types";
import { getTrustedOrigin } from "@/lib/security/csrf";
import { isValidPublicId } from "@/lib/security/manage-token";

export type ShareState =
  | { kind: "public"; report: PublicReportDto }
  | { kind: "not_found" }
  | { kind: "database_unavailable" };

export interface ResolveShareDeps {
  dbClient?: ReportsDbClient | null;
}

/**
 * Single server-side resolution path for /r/[publicId] page, metadata, and OG image.
 * Calls getPublicReportOnly() EXCLUSIVELY — never reads cookies, never exposes private reports.
 */
export async function resolvePublicReportState(
  publicId: string,
  deps?: ResolveShareDeps,
): Promise<ShareState> {
  if (!isValidPublicId(publicId)) {
    return { kind: "not_found" };
  }

  let client: ReportsDbClient | null = null;
  if (deps && "dbClient" in deps) {
    client = deps.dbClient ?? null;
  } else {
    const { getServerEnv, isDatabaseConfigured } = await import(
      "@/lib/config/env"
    );
    const env = getServerEnv();
    if (isDatabaseConfigured(env)) {
      const { getSupabaseServerClient } = await import(
        "@/lib/db/supabase-server"
      );
      client = getSupabaseServerClient();
    }
  }

  if (!client) {
    return { kind: "database_unavailable" };
  }

  try {
    const report = await getPublicReportOnly(client, publicId);
    if (!report) {
      return { kind: "not_found" };
    }
    return { kind: "public", report };
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return { kind: "database_unavailable" };
    }
    return { kind: "database_unavailable" };
  }
}

/**
 * Generates strict non-indexed Open Graph & Twitter/X metadata.
 * Uses ONLY configured NEXT_PUBLIC_SITE_URL origin (never Host/X-Forwarded-Host).
 * Private, deleted, missing, invalid, and unavailable reports return generic metadata only.
 */
export function buildShareMetadata(
  state: ShareState,
  publicId: string,
  configuredSiteUrl: string,
): Metadata {
  const origin = getTrustedOrigin(configuredSiteUrl);
  const robots = { index: false, follow: false, nocache: true };

  if (state.kind !== "public") {
    const genericTitle =
      state.kind === "database_unavailable"
        ? "Report Temporarily Unavailable"
        : "Report Unavailable";
    const genericDescription =
      "This TokenPilot LLM cost optimization report is not publicly available.";
    return {
      title: genericTitle,
      description: genericDescription,
      robots,
      openGraph: {
        type: "website",
        title: `${genericTitle} | TokenPilot`,
        description: genericDescription,
        siteName: "TokenPilot",
      },
      twitter: {
        card: "summary_large_image",
        title: `${genericTitle} | TokenPilot`,
        description: genericDescription,
      },
    };
  }

  const { report } = state;
  const safeTitle = report.title.trim().slice(0, 80) || "LLM Cost Analysis";
  const shareUrl = `${origin}/r/${report.publicId}`;
  const ogImageUrl = `${origin}/r/${report.publicId}/opengraph-image`;
  const monthlySavings = formatUsdExact(report.monthlySavingsUsd);
  const savingsPct = `${report.savingsPercentage}%`;
  const count = report.workloads.length;
  const description = `Estimated savings: ${monthlySavings}/mo (${savingsPct}) across ${count} workload${count === 1 ? "" : "s"}. Deterministic USD estimate — not a guarantee.`;

  return {
    title: safeTitle,
    description,
    robots,
    openGraph: {
      type: "website",
      url: shareUrl,
      title: `${safeTitle} — TokenPilot`,
      description,
      siteName: "TokenPilot",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${safeTitle} — TokenPilot estimated USD savings summary`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${safeTitle} — TokenPilot`,
      description,
      images: [ogImageUrl],
    },
  };
}

export type OgPayload =
  | {
      isPublic: true;
      title: string;
      monthlySavings: string;
      annualSavings: string;
      savingsPct: string;
      baseline: string;
      optimized: string;
      conservationEq: string;
      pricingVersion: string;
      workloadCount: number;
    }
  | { isPublic: false };

export function buildOgPayload(state: ShareState): OgPayload {
  if (state.kind !== "public") {
    return { isPublic: false };
  }
  const { report } = state;
  return {
    isPublic: true,
    title: report.title.trim().slice(0, 72) || "LLM Cost Analysis",
    monthlySavings: formatUsd(report.monthlySavingsUsd),
    annualSavings: formatUsd(report.annualSavingsUsd),
    savingsPct: `${report.savingsPercentage}%`,
    baseline: formatUsdExact(report.baselineMonthlyCostUsd),
    optimized: formatUsdExact(report.optimizedMonthlyCostUsd),
    conservationEq: formatConservationEquation(
      report.baselineMonthlyCostUsd,
      report.monthlySavingsUsd,
      report.optimizedMonthlyCostUsd,
    ),
    pricingVersion: report.pricingVersion,
    workloadCount: report.workloads.length,
  };
}
