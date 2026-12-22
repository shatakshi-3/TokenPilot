import "server-only";
import { NextResponse } from "next/server";
import { getServerEnv, isDatabaseConfigured } from "@/lib/config/env";
import { calculateReport } from "@/lib/cost-engine";
import {
  createReportRecord,
  DatabaseUnavailableError,
  deleteReportAsOwner,
  getAuthorizedReport,
  PricingSnapshotConflictError,
  ReportNotFoundError,
  UnauthorizedReportError,
  updateReportAsOwner,
  type ReportsDbClient,
} from "@/lib/db/reports-repo";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import { verifyCsrfRequest } from "@/lib/security/csrf";
import { jsonError, readBoundedJsonBody } from "@/lib/security/http-errors";
import {
  buildClearManageCookieHeader,
  buildManageCookieHeader,
  isValidPublicId,
  readManageTokenFromRequest,
  shouldUseSecureCookie,
} from "@/lib/security/manage-token";
import {
  getClientIp,
  SlidingWindowRateLimiter,
} from "@/lib/security/rate-limit";
import {
  createReportRequestSchema,
  MAX_REPORT_BODY_BYTES,
  updateReportRequestSchema,
} from "@/lib/validation/report";

const CREATE_LIMITER = new SlidingWindowRateLimiter(20, 10 * 60 * 1000);
const READ_LIMITER = new SlidingWindowRateLimiter(120, 10 * 60 * 1000);
const MUTATE_LIMITER = new SlidingWindowRateLimiter(60, 10 * 60 * 1000);

export interface ReportHandlerDeps {
  dbClient?: ReportsDbClient | null;
  trustedSiteUrl?: string;
  createLimiter?: SlidingWindowRateLimiter;
  readLimiter?: SlidingWindowRateLimiter;
  mutateLimiter?: SlidingWindowRateLimiter;
  secureCookies?: boolean;
}

async function resolveDbClient(
  deps?: ReportHandlerDeps,
): Promise<ReportsDbClient | null> {
  if (deps && "dbClient" in deps) {
    return deps.dbClient ?? null;
  }
  const env = getServerEnv();
  if (!isDatabaseConfigured(env)) return null;
  const { getSupabaseServerClient } = await import("@/lib/db/supabase-server");
  return getSupabaseServerClient();
}

function resolveTrustedSiteUrl(deps?: ReportHandlerDeps): string {
  return deps?.trustedSiteUrl ?? getServerEnv().NEXT_PUBLIC_SITE_URL;
}

function mapRepoError(error: unknown): NextResponse {
  if (error instanceof PricingSnapshotConflictError) {
    return jsonError(409, "pricing_snapshot_conflict", error.message);
  }
  if (error instanceof UnauthorizedReportError) {
    return jsonError(401, "unauthorized", error.message);
  }
  if (error instanceof ReportNotFoundError) {
    return jsonError(404, "not_found", "Report not found.");
  }
  if (error instanceof DatabaseUnavailableError) {
    return jsonError(
      503,
      "database_unavailable",
      "Report storage is currently unavailable. Offline analysis, charts, and browser drafts remain fully usable.",
    );
  }
  return jsonError(500, "internal_error", "An unexpected server error occurred.");
}

/** POST /api/reports — validates inputs, recomputes costs server-side, stores hash-only token cookie. */
export async function handleCreateReport(
  request: Request,
  deps?: ReportHandlerDeps,
): Promise<Response> {
  const csrf = verifyCsrfRequest(request, {
    trustedSiteUrl: resolveTrustedSiteUrl(deps),
    requireJsonContentType: true,
  });
  if (!csrf.ok) {
    return jsonError(csrf.status, csrf.code, csrf.message);
  }

  const limiter = deps?.createLimiter ?? CREATE_LIMITER;
  const limit = limiter.check(getClientIp(request));
  if (!limit.allowed) {
    return jsonError(
      429,
      "rate_limited",
      "Too many report saves. Please wait a moment and try again.",
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  const body = await readBoundedJsonBody(request, MAX_REPORT_BODY_BYTES);
  if (!body.ok) {
    return jsonError(body.status, body.code, body.message);
  }

  const parsed = createReportRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      400,
      "validation_error",
      parsed.error.issues[0]?.message ?? "Invalid report payload.",
    );
  }

  const client = await resolveDbClient(deps);
  if (!client) {
    return jsonError(
      503,
      "database_unavailable",
      "Report storage is not configured in this environment. Core analysis and browser drafts remain fully usable.",
    );
  }

  const env = getServerEnv();
  let calculated;
  try {
    calculated = calculateReport(parsed.data.workloads, MODEL_CATALOG, {
      cacheWriteFraction: parsed.data.engineOptions?.cacheWriteFraction,
      committedDiscountPct:
        parsed.data.engineOptions?.committedDiscountPct ??
        env.METERLINE_DISCOUNT_PCT,
      deepseekScheduleMode: parsed.data.engineOptions?.deepseekScheduleMode,
      executionTimestampUtc: parsed.data.engineOptions?.executionTimestampUtc,
      workloadExecutionPattern:
        parsed.data.engineOptions?.workloadExecutionPattern,
      mistralRegionalEndpoint:
        parsed.data.engineOptions?.mistralRegionalEndpoint,
      highSavingsThresholdUsd: env.METERLINE_SAVINGS_THRESHOLD_USD,
      lowSavingsThresholdUsd: env.LOW_SAVINGS_THRESHOLD_USD,
    });
  } catch {
    return jsonError(
      400,
      "calculation_error",
      "Unable to calculate costs for the provided workload configuration.",
    );
  }

  try {
    const created = await createReportRecord(client, {
      title: parsed.data.title,
      isPublic: parsed.data.isPublic,
      workloads: parsed.data.workloads,
      calculated,
    });

    const secure =
      deps?.secureCookies ??
      shouldUseSecureCookie(resolveTrustedSiteUrl(deps));
    const cookieHeader = buildManageCookieHeader(
      created.report.publicId,
      created.rawManageToken,
      { secure },
    );

    // NEVER return rawManageToken or manage_token_hash in JSON body or URLs.
    return NextResponse.json(
      { report: created.report },
      {
        status: 201,
        headers: {
          "Set-Cookie": cookieHeader,
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return mapRepoError(error);
  }
}

/** GET /api/reports/[publicId] — owner gets full report; unauth gets public DTO or 404. */
export async function handleGetReport(
  request: Request,
  publicId: string,
  deps?: ReportHandlerDeps,
): Promise<Response> {
  if (!isValidPublicId(publicId)) {
    return jsonError(400, "invalid_id", "Invalid report identifier.");
  }

  const limiter = deps?.readLimiter ?? READ_LIMITER;
  const limit = limiter.check(getClientIp(request));
  if (!limit.allowed) {
    return jsonError(
      429,
      "rate_limited",
      "Too many report lookups. Please wait a moment and try again.",
      { "Retry-After": String(limit.retryAfterSeconds) },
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

  try {
    const result = await getAuthorizedReport(client, publicId, manageToken);
    if (!result) {
      return jsonError(404, "not_found", "Report not found.");
    }

    return NextResponse.json(
      { report: result.report },
      {
        status: 200,
        headers: {
          "Cache-Control":
            result.access === "owner" ? "private, no-store" : "no-store",
        },
      },
    );
  } catch (error) {
    return mapRepoError(error);
  }
}

/** PATCH /api/reports/[publicId] — owner-only update of title / isPublic with CSRF guard. */
export async function handleUpdateReport(
  request: Request,
  publicId: string,
  deps?: ReportHandlerDeps,
): Promise<Response> {
  if (!isValidPublicId(publicId)) {
    return jsonError(400, "invalid_id", "Invalid report identifier.");
  }

  const csrf = verifyCsrfRequest(request, {
    trustedSiteUrl: resolveTrustedSiteUrl(deps),
    requireJsonContentType: true,
  });
  if (!csrf.ok) {
    return jsonError(csrf.status, csrf.code, csrf.message);
  }

  const limiter = deps?.mutateLimiter ?? MUTATE_LIMITER;
  const limit = limiter.check(getClientIp(request));
  if (!limit.allowed) {
    return jsonError(
      429,
      "rate_limited",
      "Too many update requests. Please wait a moment and try again.",
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  const body = await readBoundedJsonBody(request, 8_192);
  if (!body.ok) {
    return jsonError(body.status, body.code, body.message);
  }

  const parsed = updateReportRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonError(
      400,
      "validation_error",
      parsed.error.issues[0]?.message ?? "Invalid update payload.",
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

  try {
    const updated = await updateReportAsOwner(
      client,
      publicId,
      manageToken,
      parsed.data,
    );
    return NextResponse.json(
      { report: updated },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return mapRepoError(error);
  }
}

/** DELETE /api/reports/[publicId] — owner-only delete with CSRF guard and cookie clear. */
export async function handleDeleteReport(
  request: Request,
  publicId: string,
  deps?: ReportHandlerDeps,
): Promise<Response> {
  if (!isValidPublicId(publicId)) {
    return jsonError(400, "invalid_id", "Invalid report identifier.");
  }

  const csrf = verifyCsrfRequest(request, {
    trustedSiteUrl: resolveTrustedSiteUrl(deps),
    requireJsonContentType: false,
  });
  if (!csrf.ok) {
    return jsonError(csrf.status, csrf.code, csrf.message);
  }

  const limiter = deps?.mutateLimiter ?? MUTATE_LIMITER;
  const limit = limiter.check(getClientIp(request));
  if (!limit.allowed) {
    return jsonError(
      429,
      "rate_limited",
      "Too many delete requests. Please wait a moment and try again.",
      { "Retry-After": String(limit.retryAfterSeconds) },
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

  try {
    await deleteReportAsOwner(client, publicId, manageToken);
    const secure =
      deps?.secureCookies ??
      shouldUseSecureCookie(resolveTrustedSiteUrl(deps));
    return NextResponse.json(
      { deleted: true, publicId },
      {
        status: 200,
        headers: {
          "Set-Cookie": buildClearManageCookieHeader(publicId, { secure }),
          "Cache-Control": "private, no-store",
        },
      },
    );
  } catch (error) {
    return mapRepoError(error);
  }
}
