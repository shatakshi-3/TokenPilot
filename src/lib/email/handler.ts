import "server-only";
import { NextResponse } from "next/server";
import { getServerEnv, isDatabaseConfigured } from "@/lib/config/env";
import {
  DatabaseUnavailableError,
  getAuthorizedReport,
  type ReportsDbClient,
} from "@/lib/db/reports-repo";
import {
  EmailDeliveryError,
  sendBrevoReportEmail,
} from "@/lib/email/brevo";
import { verifyCsrfRequest } from "@/lib/security/csrf";
import { jsonError, readBoundedJsonBody } from "@/lib/security/http-errors";
import {
  isValidPublicId,
  readManageTokenFromRequest,
} from "@/lib/security/manage-token";
import {
  getClientIp,
  SlidingWindowRateLimiter,
} from "@/lib/security/rate-limit";
import {
  MAX_EMAIL_BODY_BYTES,
  sendReportEmailRequestSchema,
} from "@/lib/validation/email";

const EMAIL_LIMITER = new SlidingWindowRateLimiter(5, 10 * 60 * 1000);

export interface ReportEmailHandlerDeps {
  emailEnabled?: boolean;
  dbClient?: ReportsDbClient | null;
  trustedSiteUrl?: string;
  rateLimiter?: SlidingWindowRateLimiter;
  brevoApiKey?: string;
  brevoSenderEmail?: string;
  brevoSenderName?: string;
  emailTestRecipient?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

async function resolveDbClient(
  deps?: ReportEmailHandlerDeps,
): Promise<ReportsDbClient | null> {
  if (deps && "dbClient" in deps) {
    return deps.dbClient ?? null;
  }
  const env = getServerEnv();
  if (!isDatabaseConfigured(env)) return null;
  const { getSupabaseServerClient } = await import("@/lib/db/supabase-server");
  return getSupabaseServerClient();
}

/**
 * POST /api/reports/[publicId]/email
 * Owner-only endpoint to email a *public* saved report link via Brevo.
 */
export async function handleSendReportEmail(
  request: Request,
  publicId: string,
  deps?: ReportEmailHandlerDeps,
): Promise<Response> {
  const env = getServerEnv();
  const enabled = deps?.emailEnabled ?? env.ENABLE_TRANSACTIONAL_EMAIL;
  if (!enabled) {
    return jsonError(
      503,
      "email_disabled",
      "Transactional email is disabled in this environment.",
    );
  }

  if (!isValidPublicId(publicId)) {
    return jsonError(400, "invalid_id", "Invalid report identifier.");
  }

  const trustedSiteUrl = deps?.trustedSiteUrl ?? env.NEXT_PUBLIC_SITE_URL;
  const csrf = verifyCsrfRequest(request, {
    trustedSiteUrl,
    requireJsonContentType: true,
  });
  if (!csrf.ok) {
    return jsonError(csrf.status, csrf.code, csrf.message);
  }

  const limiter = deps?.rateLimiter ?? EMAIL_LIMITER;
  const limit = limiter.check(getClientIp(request));
  if (!limit.allowed) {
    return jsonError(
      429,
      "rate_limited",
      "Too many email requests. Please wait a moment and try again.",
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  const body = await readBoundedJsonBody(request, MAX_EMAIL_BODY_BYTES);
  if (!body.ok) {
    return jsonError(body.status, body.code, body.message);
  }

  const parsed = sendReportEmailRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      400,
      "validation_error",
      parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
    );
  }

  const client = await resolveDbClient(deps);
  if (!client) {
    return jsonError(
      503,
      "database_unavailable",
      "Report storage is currently unavailable.",
    );
  }

  const manageToken = readManageTokenFromRequest(request, publicId);
  if (!manageToken) {
    return jsonError(
      401,
      "unauthorized",
      "Owner management token is missing or invalid.",
    );
  }

  let authorized;
  try {
    authorized = await getAuthorizedReport(client, publicId, manageToken);
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return jsonError(
        503,
        "database_unavailable",
        "Report storage is currently unavailable.",
      );
    }
    return jsonError(500, "internal_error", "An unexpected server error occurred.");
  }

  if (!authorized) {
    return jsonError(404, "not_found", "Report not found.");
  }

  if (authorized.access !== "owner") {
    return jsonError(
      401,
      "unauthorized",
      "Only the report owner can email a saved report link.",
    );
  }

  // Server-side visibility gate immediately before sending: never email private report URLs.
  if (!authorized.report.isPublic) {
    return jsonError(
      400,
      "private_report",
      "Only public reports can be emailed. Make this report public first so the recipient can open the link.",
    );
  }

  try {
    const result = await sendBrevoReportEmail(
      parsed.data.recipientEmail,
      authorized.report,
      {
        apiKey: deps && "brevoApiKey" in deps ? deps.brevoApiKey : env.BREVO_API_KEY,
        senderEmail:
          deps && "brevoSenderEmail" in deps
            ? deps.brevoSenderEmail
            : env.BREVO_SENDER_EMAIL,
        senderName:
          deps && "brevoSenderName" in deps
            ? deps.brevoSenderName
            : env.BREVO_SENDER_NAME,
        testRecipient:
          deps && "emailTestRecipient" in deps
            ? deps.emailTestRecipient
            : env.EMAIL_TEST_RECIPIENT,
        trustedSiteUrl,
        fetchImpl: deps?.fetchImpl,
        timeoutMs: deps?.timeoutMs,
      },
    );

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof EmailDeliveryError) {
      return jsonError(error.statusCode, error.code, error.message);
    }
    return jsonError(500, "internal_error", "An unexpected server error occurred.");
  }
}
