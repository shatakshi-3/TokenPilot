import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/config/env";
import { IntakeError, type IntakeAdapter } from "@/lib/intake/adapter";
import { OllamaIntakeAdapter } from "@/lib/intake/ollama";
import {
  getClientIp,
  SlidingWindowRateLimiter,
} from "@/lib/security/rate-limit";
import { intakeRequestSchema } from "@/lib/validation/intake";

const INTAKE_MAX_REQUESTS = 10;
const INTAKE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const intakeRateLimiter = new SlidingWindowRateLimiter(
  INTAKE_MAX_REQUESTS,
  INTAKE_WINDOW_MS,
);

const MAX_BODY_BYTES = 16_384;

export async function handleIntakePost(
  request: Request,
  deps?: {
    aiIntakeEnabled?: boolean;
    adapter?: IntakeAdapter;
    rateLimiter?: SlidingWindowRateLimiter;
  },
): Promise<Response> {
  const env = getServerEnv();
  const enabled = deps?.aiIntakeEnabled ?? env.ENABLE_AI_INTAKE;

  if (!enabled) {
    return NextResponse.json(
      {
        error: {
          code: "ai_unavailable",
          message:
            "AI-assisted extraction is disabled in this environment (zero paid AI APIs). Please use manual entry below.",
        },
      },
      { status: 503 },
    );
  }

  const limiter = deps?.rateLimiter ?? intakeRateLimiter;
  const limit = limiter.check(getClientIp(request));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "rate_limited",
          message:
            "Too many extraction requests. Please wait a moment or continue with manual entry.",
        },
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const length = Number(contentLengthHeader);
    if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "payload_too_large",
            message: "Request body is too large. Shorten your workload description.",
          },
        },
        { status: 413 },
      );
    }
  }

  let body: unknown;
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "payload_too_large",
            message: "Request body is too large. Shorten your workload description.",
          },
        },
        { status: 413 },
      );
    }
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "invalid_request",
          message: "Request body must be valid JSON.",
        },
      },
      { status: 400 },
    );
  }

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "validation_error",
          message:
            parsed.error.issues[0]?.message ??
            "Please provide a valid plain-English workload description.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const adapter =
      deps?.adapter ??
      new OllamaIntakeAdapter({
        baseUrl: env.OLLAMA_BASE_URL,
        model: env.OLLAMA_MODEL,
      });

    const result = await adapter.extract(parsed.data.text);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof IntakeError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      {
        error: {
          code: "ai_unavailable",
          message:
            "AI-assisted extraction is unavailable right now. Please continue with manual entry.",
        },
      },
      { status: 503 },
    );
  }
}
