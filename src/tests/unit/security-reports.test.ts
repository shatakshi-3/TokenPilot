import { describe, expect, it } from "vitest";
import { createTimeoutFetch } from "@/lib/db/supabase-server";
import { verifyCsrfRequest } from "@/lib/security/csrf";
import {
  getClientIp,
  SlidingWindowRateLimiter,
} from "@/lib/security/rate-limit";
import {
  buildClearManageCookieHeader,
  buildManageCookieHeader,
  generateManageToken,
  generatePublicId,
  hashManageToken,
  isValidPublicId,
  readManageTokenFromRequest,
  verifyManageToken,
} from "@/lib/security/manage-token";
import {
  createReportRequestSchema,
  updateReportRequestSchema,
} from "@/lib/validation/report";

const SAMPLE_WORKLOAD = {
  id: "w1",
  workloadName: "Support Chat",
  provider: "anthropic" as const,
  model: "anthropic/claude-sonnet-5.5",
  monthlyRequests: 50_000,
  avgInputTokensPerRequest: 1500,
  avgOutputTokensPerRequest: 500,
  taskCategory: "chat" as const,
  qualityRequirement: "good enough is fine" as const,
  repeatedPrefixPercentage: 40,
  batchEligiblePercentage: 0,
  latencySensitive: true,
  privateNotes: "Internal ticket escalation bot",
};

describe("manage-token security", () => {
  it("generates high-entropy URL-safe publicId and 256-bit manage tokens", () => {
    const id1 = generatePublicId();
    const id2 = generatePublicId();
    expect(isValidPublicId(id1)).toBe(true);
    expect(isValidPublicId(id2)).toBe(true);
    expect(id1).not.toBe(id2);
    expect(id1.length).toBeGreaterThanOrEqual(22);

    const tok1 = generateManageToken();
    const tok2 = generateManageToken();
    expect(tok1.length).toBeGreaterThanOrEqual(43);
    expect(tok1).not.toBe(tok2);
  });

  it("hashes tokens deterministically with SHA-256 and verifies in constant time", () => {
    const raw = generateManageToken();
    const hash = hashManageToken(raw);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(raw);

    expect(verifyManageToken(raw, hash)).toBe(true);
    expect(verifyManageToken(`${raw}x`, hash)).toBe(false);
    expect(verifyManageToken(generateManageToken(), hash)).toBe(false);
    expect(verifyManageToken("", hash)).toBe(false);
    expect(verifyManageToken(null, hash)).toBe(false);
    expect(verifyManageToken(raw, "not-a-hex-hash")).toBe(false);
  });

  it("builds scoped HttpOnly SameSite=Lax cookies with Secure flag control", () => {
    const publicId = generatePublicId();
    const raw = generateManageToken();

    const prodCookie = buildManageCookieHeader(publicId, raw, { secure: true });
    expect(prodCookie).toContain(`tp_mgr_${publicId}=${raw}`);
    expect(prodCookie).toContain("HttpOnly");
    expect(prodCookie).toContain("SameSite=Lax");
    expect(prodCookie).toContain(`Path=/api/reports/${publicId}`);
    expect(prodCookie).toContain("Secure");
    expect(prodCookie).toContain("Max-Age=31536000");

    const devCookie = buildManageCookieHeader(publicId, raw, { secure: false });
    expect(devCookie).not.toContain("; Secure");

    const cleared = buildClearManageCookieHeader(publicId, { secure: true });
    expect(cleared).toContain(`tp_mgr_${publicId}=;`);
    expect(cleared).toContain("Max-Age=0");
    expect(cleared).toContain("HttpOnly");
    expect(cleared).toContain("Secure");
  });

  it("reads ONLY the cookie scoped to the requested publicId and rejects duplicate cookie tossing", () => {
    const idA = generatePublicId();
    const idB = generatePublicId();
    const tokA = generateManageToken();
    const tokB = generateManageToken();
    const req = new Request(`https://tokenpilot.example/api/reports/${idA}`, {
      headers: {
        cookie: `other=1; tp_mgr_${idB}=${tokB}; tp_mgr_${idA}=${tokA}`,
      },
    });
    expect(readManageTokenFromRequest(req, idA)).toBe(tokA);
    expect(readManageTokenFromRequest(req, idB)).toBe(tokB);
    expect(readManageTokenFromRequest(req, "invalid!")).toBeNull();

    // Duplicate cookie names (cookie-tossing attempt) fail closed
    const tossed = new Request(`https://tokenpilot.example/api/reports/${idA}`, {
      headers: {
        cookie: `tp_mgr_${idA}=${tokA}; tp_mgr_${idA}=${tokB}`,
      },
    });
    expect(readManageTokenFromRequest(tossed, idA)).toBeNull();

    // Non-base64url control/space characters rejected
    const badCharset = new Request(`https://tokenpilot.example/api/reports/${idA}`, {
      headers: {
        cookie: `tp_mgr_${idA}=bad!token$with@symbols==`,
      },
    });
    expect(readManageTokenFromRequest(badCharset, idA)).toBeNull();
  });
});

describe("CSRF protection (trusted configured origin only)", () => {
  const TRUSTED = "https://tokenpilot.example";

  it("allows matching Origin with application/json Content-Type", () => {
    const req = new Request("https://tokenpilot.example/api/reports", {
      method: "POST",
      headers: {
        origin: TRUSTED,
        "content-type": "application/json; charset=utf-8",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(
      verifyCsrfRequest(req, {
        trustedSiteUrl: TRUSTED,
        requireJsonContentType: true,
      }),
    ).toEqual({ ok: true });
  });

  it("ignores spoofed Host / X-Forwarded-Host headers and rejects untrusted Origin", () => {
    const req = new Request("https://evil.example/api/reports", {
      method: "POST",
      headers: {
        host: "evil.example",
        "x-forwarded-host": "evil.example",
        origin: "https://evil.example",
        "content-type": "application/json",
      },
    });
    const res = verifyCsrfRequest(req, {
      trustedSiteUrl: TRUSTED,
      requireJsonContentType: true,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(403);
      expect(res.code).toBe("csrf_rejected");
    }
  });

  it("rejects Sec-Fetch-Site: cross-site, Origin: null, and missing headers", () => {
    const crossSite = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { origin: TRUSTED, "sec-fetch-site": "cross-site" },
    });
    expect(
      verifyCsrfRequest(crossSite, { trustedSiteUrl: TRUSTED }).ok,
    ).toBe(false);

    const nullOrigin = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { origin: "null" },
    });
    expect(
      verifyCsrfRequest(nullOrigin, { trustedSiteUrl: TRUSTED }).ok,
    ).toBe(false);

    const missingAll = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
    });
    expect(
      verifyCsrfRequest(missingAll, { trustedSiteUrl: TRUSTED }).ok,
    ).toBe(false);

    const sameSiteNoOrigin = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { "sec-fetch-site": "same-site" },
    });
    expect(
      verifyCsrfRequest(sameSiteNoOrigin, { trustedSiteUrl: TRUSTED }).ok,
    ).toBe(false);
  });

  it("rejects non-JSON Content-Type on POST/PATCH with 415", () => {
    const formReq = new Request(`${TRUSTED}/api/reports`, {
      method: "POST",
      headers: {
        origin: TRUSTED,
        "content-type": "application/x-www-form-urlencoded",
      },
    });
    const res = verifyCsrfRequest(formReq, {
      trustedSiteUrl: TRUSTED,
      requireJsonContentType: true,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(415);
    }
  });

  it("rejects Origin with path, trailing slash, credentials, wrong port, or malformed URL", () => {
    const badOrigins = [
      `${TRUSTED}/path`,
      `${TRUSTED}/`,
      "https://user:pass@tokenpilot.example",
      "https://tokenpilot.example:8443",
      "https://sub.tokenpilot.example",
      "not-a-valid-url",
      "javascript:alert(1)",
    ];
    for (const origin of badOrigins) {
      const req = new Request(`${TRUSTED}/api/reports`, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
      });
      const res = verifyCsrfRequest(req, {
        trustedSiteUrl: TRUSTED,
        requireJsonContentType: true,
      });
      expect(res.ok).toBe(false);
    }
  });

  it("handles Referer fallback, untrusted Referer, and Sec-Fetch-Site: same-origin", () => {
    const goodReferer = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { referer: `${TRUSTED}/results?tab=saved` },
    });
    expect(verifyCsrfRequest(goodReferer, { trustedSiteUrl: TRUSTED }).ok).toBe(true);

    const badReferer = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { referer: "https://evil.example/results" },
    });
    expect(verifyCsrfRequest(badReferer, { trustedSiteUrl: TRUSTED }).ok).toBe(false);

    const credReferer = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { referer: "https://user:pass@tokenpilot.example/results" },
    });
    expect(verifyCsrfRequest(credReferer, { trustedSiteUrl: TRUSTED }).ok).toBe(false);

    const sameOriginOnly = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { "sec-fetch-site": "same-origin" },
    });
    expect(verifyCsrfRequest(sameOriginOnly, { trustedSiteUrl: TRUSTED }).ok).toBe(true);

    // Explicit Origin: null MUST fail even if Sec-Fetch-Site claims same-origin
    const nullWithSameOrigin = new Request(`${TRUSTED}/api/reports`, {
      method: "DELETE",
      headers: { origin: "null", "sec-fetch-site": "same-origin" },
    });
    expect(
      verifyCsrfRequest(nullWithSameOrigin, { trustedSiteUrl: TRUSTED }).ok,
    ).toBe(false);
  });
});

describe("report request validation", () => {
  it("defaults isPublic to false and strips forged owner/total/token fields", () => {
    const parsed = createReportRequestSchema.parse({
      title: "Q1 Audit",
      workloads: [SAMPLE_WORKLOAD],
      ownerId: "attacker-uuid",
      manageTokenHash: "a".repeat(64),
      baselineMonthlyCostUsd: "0.01",
    });
    expect(parsed.isPublic).toBe(false);
    expect("ownerId" in parsed).toBe(false);
    expect("manageTokenHash" in parsed).toBe(false);
    expect("baselineMonthlyCostUsd" in parsed).toBe(false);
  });

  it("rejects empty PATCH update payloads", () => {
    expect(updateReportRequestSchema.safeParse({}).success).toBe(false);
    expect(
      updateReportRequestSchema.safeParse({ isPublic: true }).success,
    ).toBe(true);
    expect(
      updateReportRequestSchema.safeParse({ title: "Renamed" }).success,
    ).toBe(true);
  });
});

describe("Phase 11 reliability hardening (REL-01, DB-01)", () => {
  it("enforces strict maxEntries cap even when all rate-limiter keys remain active", () => {
    const limiter = new SlidingWindowRateLimiter(5, 600_000, 100);
    const now = 1_000_000;
    for (let i = 0; i < 500; i++) {
      limiter.check(`198.51.100.${i}`, now);
    }
    expect(limiter.size).toBe(100);
  });

  it("prefers platform-verified x-vercel-forwarded-for over spoofable x-forwarded-for", () => {
    const req = new Request("https://tokenpilot.example/api/reports", {
      headers: {
        "x-vercel-forwarded-for": "203.0.113.5",
        "x-real-ip": "198.51.100.7",
        "x-forwarded-for": "10.0.0.1, 10.0.0.2",
      },
    });
    expect(getClientIp(req)).toBe("203.0.113.5");

    const reqReal = new Request("https://tokenpilot.example/api/reports", {
      headers: {
        "x-real-ip": "198.51.100.7",
        "x-forwarded-for": "10.0.0.1",
      },
    });
    expect(getClientIp(reqReal)).toBe("198.51.100.7");

    const reqFwd = new Request("https://tokenpilot.example/api/reports", {
      headers: { "x-forwarded-for": "192.0.2.9, 10.0.0.1" },
    });
    expect(getClientIp(reqFwd)).toBe("192.0.2.9");
  });

  it("aborts stalled Supabase fetch requests via createTimeoutFetch", async () => {
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(init.signal?.reason ?? new DOMException("Aborted", "TimeoutError"));
        });
      });

    const boundedFetch = createTimeoutFetch(30, hangingFetch);
    await expect(
      boundedFetch("https://example.supabase.co/rest/v1/reports"),
    ).rejects.toThrow();
  });
});
