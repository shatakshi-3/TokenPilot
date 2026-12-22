/**
 * CSRF & Content-Type defense for state-changing Route Handlers.
 *
 * SECURITY RULE:
 * Uses ONLY the trusted configured NEXT_PUBLIC_SITE_URL origin.
 * Never trusts client-controllable Host or X-Forwarded-Host headers.
 */

export type CsrfCheckResult =
  | { ok: true }
  | { ok: false; status: 403 | 415; code: string; message: string };

export interface CsrfCheckOptions {
  /** Trusted origin URL strictly from server config (NEXT_PUBLIC_SITE_URL). */
  trustedSiteUrl: string;
  /** Require application/json Content-Type (true for POST/PATCH). */
  requireJsonContentType?: boolean;
}

function parseExactOrigin(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "null") return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    // Origin header must be strictly scheme://host[:port] — no path, slash, query, or hash.
    if (trimmed !== parsed.origin) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function parseRefererOrigin(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "null") return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getTrustedOrigin(configuredSiteUrl: string): string {
  const origin = parseRefererOrigin(configuredSiteUrl);
  if (!origin) {
    throw new Error("Invalid trusted site URL configured for CSRF verification.");
  }
  return origin;
}

export function verifyCsrfRequest(
  request: Request,
  options: CsrfCheckOptions,
): CsrfCheckResult {
  const trustedOrigin = getTrustedOrigin(options.trustedSiteUrl);

  if (options.requireJsonContentType) {
    const contentType = request.headers.get("content-type") ?? "";
    const mediaType = contentType.split(";")[0]?.trim().toLowerCase();
    if (mediaType !== "application/json") {
      return {
        ok: false,
        status: 415,
        code: "unsupported_media_type",
        message: "Content-Type must be application/json.",
      };
    }
  }

  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "cross-site") {
    return {
      ok: false,
      status: 403,
      code: "csrf_rejected",
      message: "Cross-site state-changing requests are not permitted.",
    };
  }

  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    const requestOrigin = parseExactOrigin(originHeader);
    if (requestOrigin !== trustedOrigin) {
      return {
        ok: false,
        status: 403,
        code: "csrf_rejected",
        message: "Request Origin does not match the configured site origin.",
      };
    }
    return { ok: true };
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader !== null) {
    const refererOrigin = parseRefererOrigin(refererHeader);
    if (refererOrigin !== trustedOrigin) {
      return {
        ok: false,
        status: 403,
        code: "csrf_rejected",
        message: "Request Referer does not match the configured site origin.",
      };
    }
    return { ok: true };
  }

  if (fetchSite === "same-origin") {
    return { ok: true };
  }

  return {
    ok: false,
    status: 403,
    code: "csrf_rejected",
    message: "Missing trusted Origin or Referer header for state-changing request.",
  };
}
