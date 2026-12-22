import { UnavailableReportState } from "@/components/reports/unavailable-report-state";

export default function SharedReportNotFound() {
  return <UnavailableReportState reason="not_found" />;
}
