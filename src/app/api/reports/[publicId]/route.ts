import {
  handleDeleteReport,
  handleGetReport,
  handleUpdateReport,
} from "@/lib/reports/handlers";

interface RouteContext {
  params: Promise<{ publicId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const { publicId } = await context.params;
  return handleGetReport(request, publicId);
}

export async function PATCH(request: Request, context: RouteContext) {
  const { publicId } = await context.params;
  return handleUpdateReport(request, publicId);
}

export async function DELETE(request: Request, context: RouteContext) {
  const { publicId } = await context.params;
  return handleDeleteReport(request, publicId);
}
