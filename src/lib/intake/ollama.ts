import { IntakeError, type IntakeAdapter } from "@/lib/intake/adapter";
import { buildIntakeUserPrompt, INTAKE_SYSTEM_PROMPT } from "@/lib/intake/prompt";
import {
  intakeExtractionResponseSchema,
  type IntakeExtractionResponse,
} from "@/lib/validation/intake";

export const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
export const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";
export const OLLAMA_TIMEOUT_MS = 8_000;
const ALLOWED_LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/**
 * Validates that an Ollama base URL strictly targets local loopback.
 * Prevents SSRF against external hosts, private LANs, or cloud metadata endpoints.
 */
export function validateLoopbackOllamaUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new IntakeError(
      "invalid_url",
      "Configured Ollama URL is invalid. AI-assisted extraction is disabled.",
      503,
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new IntakeError(
      "invalid_url",
      "Ollama URL must use http or https on localhost only.",
      503,
    );
  }

  if (parsed.username || parsed.password) {
    throw new IntakeError(
      "invalid_url",
      "Ollama URL must not contain embedded credentials.",
      503,
    );
  }

  if (!ALLOWED_LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new IntakeError(
      "invalid_url",
      "Ollama URL must point strictly to localhost/loopback (127.0.0.1, localhost, or ::1).",
      503,
    );
  }

  return parsed.origin;
}

export function parseAndValidateExtractionJson(
  rawContent: string,
): IntakeExtractionResponse {
  // Strip accidental markdown code fences if a small local model adds them
  const trimmed = rawContent.trim();
  const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fencedMatch?.[1]?.trim() ?? trimmed;

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(candidate);
  } catch {
    throw new IntakeError(
      "invalid_json",
      "AI extraction returned malformed JSON. Please enter your workload manually.",
      422,
    );
  }

  const validated = intakeExtractionResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new IntakeError(
      "invalid_extraction",
      "AI extraction output did not match the required schema. Please enter your workload manually.",
      422,
    );
  }

  return validated.data;
}

export interface OllamaAdapterConfig {
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface OllamaChatResponse {
  message?: {
    content?: string;
  };
}

export class OllamaIntakeAdapter implements IntakeAdapter {
  private readonly origin: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OllamaAdapterConfig = {}) {
    this.origin = validateLoopbackOllamaUrl(
      config.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
    );
    this.model = (config.model ?? DEFAULT_OLLAMA_MODEL).trim() || DEFAULT_OLLAMA_MODEL;
    this.timeoutMs = config.timeoutMs ?? OLLAMA_TIMEOUT_MS;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async extract(description: string): Promise<IntakeExtractionResponse> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.origin}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          format: "json",
          options: {
            temperature: 0,
            num_predict: 1024,
          },
          messages: [
            { role: "system", content: INTAKE_SYSTEM_PROMPT },
            { role: "user", content: buildIntakeUserPrompt(description) },
          ],
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if (
        error instanceof DOMException &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      ) {
        throw new IntakeError(
          "timeout",
          "Local Ollama timed out before completing extraction. Please continue with manual input.",
          504,
        );
      }
      if (
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      ) {
        throw new IntakeError(
          "timeout",
          "Local Ollama timed out before completing extraction. Please continue with manual input.",
          504,
        );
      }
      throw new IntakeError(
        "ai_unavailable",
        "AI-assisted extraction is unavailable because local Ollama could not be reached. Please use manual entry.",
        503,
      );
    }

    if (!response.ok) {
      throw new IntakeError(
        "upstream_error",
        "Local Ollama returned an error while extracting workload fields. Please use manual entry.",
        503,
      );
    }

    let payload: OllamaChatResponse;
    try {
      payload = (await response.json()) as OllamaChatResponse;
    } catch {
      throw new IntakeError(
        "invalid_json",
        "Local Ollama returned an unreadable response. Please use manual entry.",
        422,
      );
    }

    const content = payload.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      throw new IntakeError(
        "invalid_extraction",
        "Local Ollama returned an empty extraction. Please use manual entry.",
        422,
      );
    }

    return parseAndValidateExtractionJson(content);
  }
}
