import { describe, expect, it, vi } from "vitest";
import type { ReportsDbClient } from "@/lib/db/reports-repo";
import { handleSendReportEmail } from "@/lib/email/handler";
import {
  generateManageToken,
  generatePublicId,
  hashManageToken,
} from "@/lib/security/manage-token";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";

const SITE_URL = "https://token-pilot-blue.vercel.app";
const SECRET_API_KEY = "xkeysib-super-secret-test-key-do-not-leak";
const SENDER_EMAIL = "reports@tokenpilot.example";
const PRIVATE_NOTE = "SECRET_PRIVATE_NOTE_MUST_NOT_LEAK";

function makeMockDbClient(options: {
  publicId: string;
  manageTokenHash: string | null;
  isPublic: boolean;
  title?: string;
}): ReportsDbClient {
  const reportRow = options.manageTokenHash
    ? {
        id: "internal-db-uuid-1234",
        manage_token_hash: options.manageTokenHash,
        public_id: options.publicId,
        title: options.title ?? "Q1 <LLM> & Cost Audit",
        currency: "USD",
        baseline_monthly_cost: "1200.00",
        optimized_monthly_cost: "750.00",
        monthly_savings: "450.00",
        annual_savings: "5400.00",
        savings_percentage: "37.50",
        committed_discount_pct: "20.00",
        committed_scenario_monthly_cost: "600.00",
        committed_scenario_savings: "600.00",
        savings_tier: "moderate",
        summary_breakdown: {
          inputCost: 500,
          outputCost: 700,
          downgradeSavings: 250,
          routingSavings: 100,
          cacheSavings: 100,
          batchSavings: 0,
        },
        pricing_version: "2026-12-21-v4",
        has_unverified_models: false,
        is_public: options.isPublic,
        created_at: "2026-12-22T00:00:00Z",
        updated_at: "2026-12-22T00:00:00Z",
      }
    : null;

  const workloadRows = reportRow
    ? [
        {
          sort_order: 0,
          workload_name: "Support Chat",
          provider: "openai",
          model: "openai/gpt-6.2-astra",
          monthly_requests: 10000,
          input_tokens_per_request: 1000,
          output_tokens_per_request: 200,
          max_input_tokens_per_request: 4000,
          long_context_request_share_pct: 0,
          task_category: "chat",
          quality_requirement: "good enough is fine",
          repeated_prefix_percentage: 50,
          batch_eligible_percentage: 0,
          latency_sensitive: true,
          custom_input_price_per_1m: null,
          custom_output_price_per_1m: null,
          line_result: {},
          private_notes: PRIVATE_NOTE,
        },
      ]
    : [];

  return {
    from: (table: string) => {
      if (table === "reports") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: reportRow, error: null }),
            }),
          }),
        };
      }
      if (table === "workloads") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: workloadRows, error: null }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
    rpc: async () => ({ data: null, error: null }),
  } as unknown as ReportsDbClient;
}

function makeEmailRequest(
  publicId: string,
  body: unknown,
  opts?: {
    origin?: string;
    contentType?: string;
    manageToken?: string;
    ip?: string;
  },
): Request {
  const headers: Record<string, string> = {
    "Content-Type": opts?.contentType ?? "application/json",
    Origin: opts?.origin ?? SITE_URL,
  };
  if (opts?.manageToken) {
    headers.Cookie = `tp_mgr_${publicId}=${opts.manageToken}`;
  }
  if (opts?.ip) {
    headers["x-real-ip"] = opts.ip;
  }
  return new Request(`${SITE_URL}/api/reports/${publicId}/email`, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Brevo transactional report email handler", () => {
  it("accepts a valid public report email request without claiming delivery or leaking secrets", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: hashManageToken(manageToken),
      isPublic: true,
    });

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    const mockFetch: typeof fetch = async (url, init) => {
      capturedUrl = String(url);
      capturedInit = init;
      return new Response(JSON.stringify({ messageId: "<msg-123@brevo>" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      const res = await handleSendReportEmail(
        makeEmailRequest(
          publicId,
          { recipientEmail: "founder@example.com" },
          { manageToken },
        ),
        publicId,
        {
          emailEnabled: true,
          dbClient,
          trustedSiteUrl: SITE_URL,
          rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
          brevoApiKey: SECRET_API_KEY,
          brevoSenderEmail: SENDER_EMAIL,
          brevoSenderName: "TokenPilot",
          emailTestRecipient: undefined,
          fetchImpl: mockFetch,
        },
      );

      expect(res.status).toBe(200);
      const json = (await res.json()) as {
        accepted: boolean;
        testMode: boolean;
        message: string;
      };
      expect(json.accepted).toBe(true);
      expect(json.testMode).toBe(false);
      expect(json.message.toLowerCase()).toContain("accepted");
      expect(json.message.toLowerCase()).toContain("not guaranteed");

      expect(capturedUrl).toBe("https://api.brevo.com/v3/smtp/email");
      const headers = capturedInit?.headers as Record<string, string>;
      expect(headers["api-key"]).toBe(SECRET_API_KEY);

      const sentBody = String(capturedInit?.body ?? "");
      const parsedBody = JSON.parse(sentBody) as {
        sender: { email: string; name: string };
        to: Array<{ email: string }>;
        subject: string;
        htmlContent: string;
        textContent: string;
      };
      expect(parsedBody.sender.email).toBe(SENDER_EMAIL);
      expect(parsedBody.to).toEqual([{ email: "founder@example.com" }]);
      expect(parsedBody.htmlContent).toContain(`${SITE_URL}/r/${publicId}`);
      expect(parsedBody.htmlContent).toContain("&lt;LLM&gt;");
      expect(parsedBody.htmlContent).not.toContain("<LLM>");

      // Ensure zero secrets/private data in email body or response
      const serializedResp = JSON.stringify(json);
      for (const forbidden of [
        SECRET_API_KEY,
        manageToken,
        PRIVATE_NOTE,
        "internal-db-uuid-1234",
        "<msg-123@brevo>",
      ]) {
        expect(sentBody).not.toContain(forbidden);
        expect(serializedResp).not.toContain(forbidden);
      }

      expect(logSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      logSpy.mockRestore();
      warnSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it("rejects when ENABLE_TRANSACTIONAL_EMAIL is disabled", async () => {
    const publicId = generatePublicId();
    const res = await handleSendReportEmail(
      makeEmailRequest(publicId, { recipientEmail: "founder@example.com" }),
      publicId,
      { emailEnabled: false, trustedSiteUrl: SITE_URL },
    );
    expect(res.status).toBe(503);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("email_disabled");
  });

  it("returns 503 when BREVO_API_KEY is missing", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: hashManageToken(manageToken),
      isPublic: true,
    });

    const res = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
        brevoApiKey: undefined,
        brevoSenderEmail: SENDER_EMAIL,
      },
    );
    expect(res.status).toBe(503);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("email_not_configured");
  });

  it("rejects invalid email addresses and header-injection attempts", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    for (const badEmail of [
      "not-an-email",
      "user@example.com\r\nBcc:evil@example.com",
      "",
    ]) {
      const res = await handleSendReportEmail(
        makeEmailRequest(publicId, { recipientEmail: badEmail }, { manageToken }),
        publicId,
        {
          emailEnabled: true,
          trustedSiteUrl: SITE_URL,
          rateLimiter: new SlidingWindowRateLimiter(10, 60_000),
        },
      );
      expect(res.status).toBe(400);
    }
  });

  it("rejects private reports without calling Brevo", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: hashManageToken(manageToken),
      isPublic: false,
    });
    const fetchSpy = vi.fn();

    const res = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
        brevoApiKey: SECRET_API_KEY,
        brevoSenderEmail: SENDER_EMAIL,
        fetchImpl: fetchSpy as unknown as typeof fetch,
      },
    );

    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("private_report");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns 404 for missing reports", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: null,
      isPublic: true,
    });

    const res = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
      },
    );
    expect(res.status).toBe(404);
  });

  it("rejects missing or invalid owner authorization", async () => {
    const publicId = generatePublicId();
    const ownerToken = generateManageToken();
    const wrongToken = generateManageToken();
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: hashManageToken(ownerToken),
      isPublic: true,
    });

    const missingCookieRes = await handleSendReportEmail(
      makeEmailRequest(publicId, { recipientEmail: "founder@example.com" }),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
      },
    );
    expect(missingCookieRes.status).toBe(401);

    const wrongCookieRes = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { manageToken: wrongToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
      },
    );
    expect(wrongCookieRes.status).toBe(401);
  });

  it("rejects untrusted Origins (CSRF) and non-JSON Content-Type", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();

    const csrfRes = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { origin: "https://evil.example", manageToken },
      ),
      publicId,
      { emailEnabled: true, trustedSiteUrl: SITE_URL },
    );
    expect(csrfRes.status).toBe(403);

    const ctRes = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { contentType: "text/plain", manageToken },
      ),
      publicId,
      { emailEnabled: true, trustedSiteUrl: SITE_URL },
    );
    expect(ctRes.status).toBe(415);
  });

  it("enforces rate limiting with 429 and Retry-After", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    const limiter = new SlidingWindowRateLimiter(1, 60_000);
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: hashManageToken(manageToken),
      isPublic: true,
    });

    const first = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: limiter,
        brevoApiKey: SECRET_API_KEY,
        brevoSenderEmail: SENDER_EMAIL,
        fetchImpl: async () => new Response("{}", { status: 201 }),
      },
    );
    expect(first.status).toBe(200);

    const second = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: limiter,
      },
    );
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBeTruthy();
  });

  it("maps Brevo 400, 401, 429, 5xx, and timeouts to safe generic errors", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: hashManageToken(manageToken),
      isPublic: true,
    });

    const cases = [
      { brevoStatus: 400, expectedStatus: 502, expectedCode: "email_provider_rejected" },
      { brevoStatus: 401, expectedStatus: 503, expectedCode: "email_provider_auth_error" },
      { brevoStatus: 429, expectedStatus: 429, expectedCode: "email_provider_rate_limited" },
      { brevoStatus: 503, expectedStatus: 502, expectedCode: "email_provider_error" },
    ];

    for (const c of cases) {
      const res = await handleSendReportEmail(
        makeEmailRequest(
          publicId,
          { recipientEmail: "founder@example.com" },
          { manageToken },
        ),
        publicId,
        {
          emailEnabled: true,
          dbClient,
          trustedSiteUrl: SITE_URL,
          rateLimiter: new SlidingWindowRateLimiter(10, 60_000),
          brevoApiKey: SECRET_API_KEY,
          brevoSenderEmail: SENDER_EMAIL,
          fetchImpl: async () =>
            new Response(
              JSON.stringify({ message: `Internal Brevo detail ${SECRET_API_KEY}` }),
              { status: c.brevoStatus },
            ),
        },
      );
      expect(res.status).toBe(c.expectedStatus);
      const text = await res.text();
      expect(text).toContain(c.expectedCode);
      expect(text).not.toContain("Internal Brevo detail");
      expect(text).not.toContain(SECRET_API_KEY);
    }

    // Timeout simulation
    const timeoutRes = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "founder@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(10, 60_000),
        brevoApiKey: SECRET_API_KEY,
        brevoSenderEmail: SENDER_EMAIL,
        fetchImpl: async () => {
          const err = new Error("Request timed out");
          err.name = "TimeoutError";
          throw err;
        },
      },
    );
    expect(timeoutRes.status).toBe(504);
    const timeoutJson = (await timeoutRes.json()) as { error: { code: string } };
    expect(timeoutJson.error.code).toBe("email_timeout");
  });

  it("enforces EMAIL_TEST_RECIPIENT restriction and labels test emails clearly", async () => {
    const publicId = generatePublicId();
    const manageToken = generateManageToken();
    const dbClient = makeMockDbClient({
      publicId,
      manageTokenHash: hashManageToken(manageToken),
      isPublic: true,
    });
    const fetchSpy = vi.fn(async () => new Response("{}", { status: 201 }));

    // Disallowed arbitrary recipient in test mode
    const blocked = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "other@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(10, 60_000),
        brevoApiKey: SECRET_API_KEY,
        brevoSenderEmail: SENDER_EMAIL,
        emailTestRecipient: "qa-inbox@example.com",
        fetchImpl: fetchSpy as unknown as typeof fetch,
      },
    );
    expect(blocked.status).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Allowed configured test recipient (case-insensitive)
    const allowed = await handleSendReportEmail(
      makeEmailRequest(
        publicId,
        { recipientEmail: "QA-Inbox@example.com" },
        { manageToken },
      ),
      publicId,
      {
        emailEnabled: true,
        dbClient,
        trustedSiteUrl: SITE_URL,
        rateLimiter: new SlidingWindowRateLimiter(10, 60_000),
        brevoApiKey: SECRET_API_KEY,
        brevoSenderEmail: SENDER_EMAIL,
        emailTestRecipient: "qa-inbox@example.com",
        fetchImpl: fetchSpy as unknown as typeof fetch,
      },
    );
    expect(allowed.status).toBe(200);
    const json = (await allowed.json()) as { accepted: boolean; testMode: boolean };
    expect(json.accepted).toBe(true);
    expect(json.testMode).toBe(true);
    const sentPayload = JSON.parse(
      String((fetchSpy.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    ) as { subject: string; textContent: string };
    expect(sentPayload.subject).toContain("[TokenPilot Test]");
    expect(sentPayload.textContent).toContain("TEST MODE NOTICE");
  });
});
