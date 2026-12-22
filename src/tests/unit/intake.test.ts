import { describe, expect, it, vi } from "vitest";
import {
  OllamaIntakeAdapter,
  parseAndValidateExtractionJson,
  validateLoopbackOllamaUrl,
} from "@/lib/intake/ollama";
import { handleIntakePost } from "@/lib/intake/handler";
import { IntakeError } from "@/lib/intake/adapter";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";

const VALID_EXTRACTION_JSON = JSON.stringify({
  workloads: [
    {
      workloadName: "Support Chatbot",
      provider: "openai",
      modelHint: "GPT-4-class",
      monthlyRequests: 40000,
      avgInputTokensPerRequest: 1800,
      avgOutputTokensPerRequest: 450,
      taskCategory: "chat",
      qualityRequirement: "good enough is fine",
      repeatedPrefixPercentage: 65,
      batchEligiblePercentage: 0,
      latencySensitive: true,
      inferredFields: ["avgInputTokensPerRequest", "avgOutputTokensPerRequest", "repeatedPrefixPercentage"],
      confidenceNote: "Estimated token counts and prefix share from 'long system prompt'.",
    },
    {
      workloadName: "Nightly Ticket Tagging",
      provider: "openai",
      modelHint: "GPT-4-class",
      monthlyRequests: 200000,
      avgInputTokensPerRequest: 600,
      avgOutputTokensPerRequest: 50,
      taskCategory: "classification/extraction",
      qualityRequirement: "cheapest that works",
      repeatedPrefixPercentage: 40,
      batchEligiblePercentage: 100,
      latencySensitive: false,
      inferredFields: ["avgInputTokensPerRequest", "avgOutputTokensPerRequest", "batchEligiblePercentage"],
      confidenceNote: "Nightly batch job inferred as 100% batch-eligible.",
    },
  ],
  warnings: ["Token counts were inferred because exact averages were omitted."],
});

describe("LLM Intake Output Validation & Security", () => {
  it("accepts valid structured LLM JSON and preserves inferredFields", () => {
    const parsed = parseAndValidateExtractionJson(VALID_EXTRACTION_JSON);
    expect(parsed.workloads).toHaveLength(2);
    expect(parsed.workloads[0]?.inferredFields).toContain("avgInputTokensPerRequest");
    expect(parsed.warnings).toHaveLength(1);
  });

  it("strips accidental markdown code fences around valid JSON", () => {
    const fenced = "```json\n" + VALID_EXTRACTION_JSON + "\n```";
    const parsed = parseAndValidateExtractionJson(fenced);
    expect(parsed.workloads).toHaveLength(2);
  });

  it("rejects malformed non-JSON LLM output with invalid_json", () => {
    expect(() =>
      parseAndValidateExtractionJson("Sure! Here is your cost estimate: $500/mo."),
    ).toThrowError(IntakeError);

    try {
      parseAndValidateExtractionJson("{not valid json");
    } catch (err) {
      expect((err as IntakeError).code).toBe("invalid_json");
      expect((err as IntakeError).statusCode).toBe(422);
    }
  });

  it("rejects schema-violating LLM JSON (negative tokens, >100% prefix, invalid task)", () => {
    const badJson = JSON.stringify({
      workloads: [
        {
          workloadName: "Bad Line",
          provider: "openai",
          modelHint: "gpt",
          monthlyRequests: -100,
          avgInputTokensPerRequest: 500,
          avgOutputTokensPerRequest: 100,
          taskCategory: "made-up-category",
          qualityRequirement: "good enough is fine",
          repeatedPrefixPercentage: 150,
          batchEligiblePercentage: 0,
          latencySensitive: false,
          inferredFields: [],
        },
      ],
    });

    try {
      parseAndValidateExtractionJson(badJson);
      expect.unreachable("Should have thrown IntakeError");
    } catch (err) {
      expect(err).toBeInstanceOf(IntakeError);
      expect((err as IntakeError).code).toBe("invalid_extraction");
    }
  });

  it("blocks non-loopback Ollama URLs and embedded credentials to prevent SSRF", () => {
    expect(validateLoopbackOllamaUrl("http://127.0.0.1:11434")).toBe("http://127.0.0.1:11434");
    expect(validateLoopbackOllamaUrl("http://localhost:11434")).toBe("http://localhost:11434");
    expect(() => validateLoopbackOllamaUrl("http://user:pass@127.0.0.1:11434")).toThrowError(IntakeError);
    expect(() => validateLoopbackOllamaUrl("https://evil.example.com")).toThrowError(IntakeError);
    expect(() => validateLoopbackOllamaUrl("http://169.254.169.254/latest")).toThrowError(IntakeError);
    expect(() => validateLoopbackOllamaUrl("http://10.0.0.12:11434")).toThrowError(IntakeError);
    expect(() => validateLoopbackOllamaUrl("file:///etc/passwd")).toThrowError(IntakeError);
  });

  it("handles mocked Ollama success, timeout, HTTP error, and unreachable errors gracefully", async () => {
    const okFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ message: { content: VALID_EXTRACTION_JSON } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const okAdapter = new OllamaIntakeAdapter({ fetchImpl: okFetch });
    const res = await okAdapter.extract("We run a support bot with 40k chats.");
    expect(res.workloads).toHaveLength(2);

    const timeoutFetch = vi.fn<typeof fetch>().mockRejectedValue(
      new DOMException("Timed out", "TimeoutError"),
    );
    const timeoutAdapter = new OllamaIntakeAdapter({ fetchImpl: timeoutFetch });
    await expect(timeoutAdapter.extract("test workload description")).rejects.toMatchObject({
      code: "timeout",
      statusCode: 504,
    });

    const errFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response("boom", { status: 500 }));
    const errAdapter = new OllamaIntakeAdapter({ fetchImpl: errFetch });
    await expect(errAdapter.extract("test workload description")).rejects.toMatchObject({
      code: "upstream_error",
      statusCode: 503,
    });

    const downFetch = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("ECONNREFUSED"));
    const downAdapter = new OllamaIntakeAdapter({ fetchImpl: downFetch });
    await expect(downAdapter.extract("test workload description")).rejects.toMatchObject({
      code: "ai_unavailable",
      statusCode: 503,
    });
  });

  it("enforces sliding-window IP rate limiting", () => {
    const limiter = new SlidingWindowRateLimiter(2, 60_000, 10);
    expect(limiter.check("1.2.3.4", 1000).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", 2000).allowed).toBe(true);
    const blocked = limiter.check("1.2.3.4", 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    // Allowed again after window passes
    expect(limiter.check("1.2.3.4", 62_000).allowed).toBe(true);
  });

  it("gates POST /api/intake properly for disabled, CSRF, Content-Type, UTF-8 size, invalid, and valid requests", async () => {
    const makeReq = (
      body: string,
      opts?: { ip?: string; origin?: string; contentType?: string },
    ) =>
      new Request("http://localhost:3000/api/intake", {
        method: "POST",
        headers: {
          Origin: opts?.origin ?? "http://localhost:3000",
          "Content-Type": opts?.contentType ?? "application/json",
          "x-forwarded-for": opts?.ip ?? "10.0.0.1",
        },
        body,
      });

    // Disabled by default on Hobby / prod
    const disabledRes = await handleIntakePost(
      makeReq(JSON.stringify({ text: "We run 40k support chats monthly." })),
      { aiIntakeEnabled: false },
    );
    expect(disabledRes.status).toBe(503);

    // Cross-origin CSRF rejected
    const csrfRes = await handleIntakePost(
      makeReq(JSON.stringify({ text: "We run 40k support chats monthly." }), {
        origin: "https://evil.example",
      }),
      { aiIntakeEnabled: true, trustedSiteUrl: "http://localhost:3000" },
    );
    expect(csrfRes.status).toBe(403);

    // Non-JSON Content-Type rejected
    const ctRes = await handleIntakePost(
      makeReq("text=hello", { contentType: "application/x-www-form-urlencoded" }),
      { aiIntakeEnabled: true, trustedSiteUrl: "http://localhost:3000" },
    );
    expect(ctRes.status).toBe(415);

    // Multi-byte UTF-8 body under 16,384 JS chars (>16,384 UTF-8 bytes) rejected with 413
    const multibyteUtf8 = JSON.stringify({ text: "€".repeat(6000) });
    expect(multibyteUtf8.length).toBeLessThan(16_384);
    expect(Buffer.byteLength(multibyteUtf8, "utf8")).toBeGreaterThan(16_384);
    const utf8Res = await handleIntakePost(makeReq(multibyteUtf8), {
      aiIntakeEnabled: true,
      trustedSiteUrl: "http://localhost:3000",
      rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
    });
    expect(utf8Res.status).toBe(413);

    // Oversized text rejected
    const tooLongRes = await handleIntakePost(
      makeReq(JSON.stringify({ text: "a".repeat(2001) })),
      {
        aiIntakeEnabled: true,
        trustedSiteUrl: "http://localhost:3000",
        rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
      },
    );
    expect(tooLongRes.status).toBe(400);

    // Malformed body rejected
    const badJsonRes = await handleIntakePost(makeReq("not-json"), {
      aiIntakeEnabled: true,
      trustedSiteUrl: "http://localhost:3000",
      rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
    });
    expect(badJsonRes.status).toBe(400);

    // Valid mocked adapter flow returns 200
    const okRes = await handleIntakePost(
      makeReq(JSON.stringify({ text: "We run 40k support chats a month on GPT-4." })),
      {
        aiIntakeEnabled: true,
        trustedSiteUrl: "http://localhost:3000",
        rateLimiter: new SlidingWindowRateLimiter(5, 60_000),
        adapter: {
          extract: async () => parseAndValidateExtractionJson(VALID_EXTRACTION_JSON),
        },
      },
    );
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as { workloads: unknown[] };
    expect(okJson.workloads).toHaveLength(2);
  });
});
