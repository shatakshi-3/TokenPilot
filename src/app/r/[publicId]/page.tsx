import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedReportView } from "@/components/reports/shared-report-view";
import { UnavailableReportState } from "@/components/reports/unavailable-report-state";
import { getServerEnv } from "@/lib/config/env";
import {
  buildShareMetadata,
  resolvePublicReportState,
} from "@/lib/reports/share-view";

export const dynamic = "force-dynamic";

interface SharedReportPageProps {
  params: Promise<{ publicId: string }>;
}

/**
 * Strict public-only metadata generation.
 * Never reads management cookies; private/missing/invalid reports return generic noindex metadata.
 */
export async function generateMetadata({
  params,
}: SharedReportPageProps): Promise<Metadata> {
  const { publicId } = await params;
  const state = await resolvePublicReportState(publicId);
  return buildShareMetadata(
    state,
    publicId,
    getServerEnv().NEXT_PUBLIC_SITE_URL,
  );
}

/**
 * Strict public-only share route (/r/[publicId]):
 * - Public report → renders sanitized read-only SharedReportView.
 * - Private, deleted, missing, or invalid report → HTTP 404 (notFound()).
 * - Database unavailable → safe unavailable state without internal errors.
 *
 * No PrivateOwnerLoader, no cookie-path widening, no owner auth on this route.
 * Owners load private reports through /results → Saved Reports → Load.
 */
export default async function SharedReportPage({
  params,
}: SharedReportPageProps) {
  const { publicId } = await params;
  const state = await resolvePublicReportState(publicId);

  if (state.kind === "not_found") {
    notFound();
  }

  if (state.kind === "database_unavailable") {
    return <UnavailableReportState reason="database_unavailable" />;
  }

  return <SharedReportView report={state.report} />;
}
