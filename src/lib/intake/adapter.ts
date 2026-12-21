import type { IntakeExtractionResponse } from "@/lib/validation/intake";

export type IntakeErrorCode =
  | "ai_unavailable"
  | "invalid_url"
  | "timeout"
  | "invalid_json"
  | "invalid_extraction"
  | "upstream_error";

export class IntakeError extends Error {
  constructor(
    public readonly code: IntakeErrorCode,
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "IntakeError";
  }
}

export interface IntakeAdapter {
  extract(description: string): Promise<IntakeExtractionResponse>;
}
