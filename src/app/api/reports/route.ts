import { handleCreateReport } from "@/lib/reports/handlers";

export async function POST(request: Request) {
  return handleCreateReport(request);
}
