import { handleSendReportEmail } from "@/lib/email/handler";

interface RouteContext {
  params: Promise<{ publicId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { publicId } = await context.params;
  return handleSendReportEmail(request, publicId);
}
