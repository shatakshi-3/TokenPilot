import "server-only";
import { getTrustedOrigin } from "@/lib/security/csrf";
import type { OwnerReportDto } from "@/lib/reports/types";

export const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
export const BREVO_TIMEOUT_MS = 8_000;

export class EmailDeliveryError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "EmailDeliveryError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface BrevoConfig {
  apiKey?: string;
  senderEmail?: string;
  senderName?: string;
  testRecipient?: string;
  trustedSiteUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface SendReportEmailResult {
  accepted: true;
  testMode: boolean;
  message: string;
}

function stripControlChars(value: string): string {
  return value.replace(/[\r\n\t\0-\x1F\x7F]/g, " ").replace(/\s+/g, " ").trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatUsd(value: string | number): string {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Builds sanitized, public-only email subject, text, and HTML bodies.
 * Never includes management tokens, cookies, internal IDs, or private notes.
 */
export function buildReportEmailContent(
  report: Pick<
    OwnerReportDto,
    | "publicId"
    | "title"
    | "baselineMonthlyCostUsd"
    | "optimizedMonthlyCostUsd"
    | "monthlySavingsUsd"
    | "savingsPercentage"
    | "pricingVersion"
  >,
  trustedSiteUrl: string,
  testMode: boolean,
): {
  subject: string;
  textContent: string;
  htmlContent: string;
  shareUrl: string;
} {
  const origin = getTrustedOrigin(trustedSiteUrl);
  const shareUrl = `${origin}/r/${encodeURIComponent(report.publicId)}`;
  const safeTitle = stripControlChars(report.title).slice(0, 120) || "LLM Cost Analysis";
  const prefix = testMode ? "[TokenPilot Test] " : "";
  const subject = `${prefix}TokenPilot Report: ${safeTitle}`;

  const baseline = formatUsd(report.baselineMonthlyCostUsd);
  const optimized = formatUsd(report.optimizedMonthlyCostUsd);
  const savings = formatUsd(report.monthlySavingsUsd);
  const parsedPct = Number(report.savingsPercentage);
  const savingsPct = `${Number.isFinite(parsedPct) ? parsedPct.toFixed(1) : "0.0"}%`;
  const pricingVersion = stripControlChars(report.pricingVersion).slice(0, 40);

  const testBannerText = testMode
    ? "TEST MODE NOTICE: This is a TokenPilot test email sent only to the configured test recipient.\n\n"
    : "";

  const textContent = [
    testBannerText + `TokenPilot Cost Analysis Report: ${safeTitle}`,
    "",
    `Estimated baseline monthly spend: ${baseline}`,
    `Estimated optimized monthly spend: ${optimized}`,
    `Estimated monthly savings: ${savings} (${savingsPct})`,
    `Pricing registry version: ${pricingVersion}`,
    "",
    `View the public report: ${shareUrl}`,
    "",
    "Note: Figures are deterministic estimates based on published USD rates and user-entered workloads, not verified provider billing.",
  ].join("\n");

  const testBannerHtml = testMode
    ? `<p style="padding:10px 12px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:13px;color:#92400e;"><strong>TokenPilot Test Email:</strong> Sent in restricted test mode to the configured test recipient.</p>`
    : "";

  const htmlContent = [
    `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5;">`,
    testBannerHtml,
    `<h2 style="margin:0 0 12px;font-size:18px;">${escapeHtml(safeTitle)}</h2>`,
    `<p style="margin:0 0 16px;font-size:14px;color:#334155;">Here is the summary for your public TokenPilot LLM cost analysis report:</p>`,
    `<table style="width:100%;border-collapse:collapse;margin:0 0 18px;font-size:14px;">`,
    `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Baseline monthly spend</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${escapeHtml(baseline)}</td></tr>`,
    `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Optimized monthly spend</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${escapeHtml(optimized)}</td></tr>`,
    `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Estimated monthly savings</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;color:#047857;">${escapeHtml(savings)} (${escapeHtml(savingsPct)})</td></tr>`,
    `<tr><td style="padding:8px 0;color:#475569;">Pricing registry version</td><td style="padding:8px 0;text-align:right;">${escapeHtml(pricingVersion)}</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 18px;"><a href="${escapeHtml(shareUrl)}" style="display:inline-block;padding:10px 16px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">Open Public Report</a></p>`,
    `<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Direct link: <a href="${escapeHtml(shareUrl)}">${escapeHtml(shareUrl)}</a></p>`,
    `<p style="margin:0;font-size:12px;color:#64748b;">Estimates are based on published USD rates and user-entered workloads, not verified provider billing.</p>`,
    `</div>`,
  ].join("");

  return { subject, textContent, htmlContent, shareUrl };
}

export async function sendBrevoReportEmail(
  recipientEmail: string,
  report: OwnerReportDto,
  config: BrevoConfig,
): Promise<SendReportEmailResult> {
  const apiKey = config.apiKey?.trim();
  const senderEmail = config.senderEmail?.trim();
  if (!apiKey || !senderEmail) {
    throw new EmailDeliveryError(
      503,
      "email_not_configured",
      "Transactional email is not configured in this environment.",
    );
  }

  const normalizedRecipient = stripControlChars(recipientEmail);
  const configuredTestRecipient = config.testRecipient?.trim();
  const testMode = Boolean(configuredTestRecipient);

  if (
    configuredTestRecipient &&
    normalizedRecipient.toLowerCase() !== configuredTestRecipient.toLowerCase()
  ) {
    throw new EmailDeliveryError(
      403,
      "test_recipient_restricted",
      "Email sending is restricted to the configured test recipient in this environment.",
    );
  }

  const senderName = stripControlChars(config.senderName ?? "TokenPilot").slice(0, 120) || "TokenPilot";
  const content = buildReportEmailContent(report, config.trustedSiteUrl, testMode);
  const fetchImpl = config.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? BREVO_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetchImpl(BREVO_API_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [{ email: normalizedRecipient }],
        subject: content.subject,
        htmlContent: content.htmlContent,
        textContent: content.textContent,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new EmailDeliveryError(
        504,
        "email_timeout",
        "The email provider timed out before accepting the request. Please try again later.",
      );
    }
    throw new EmailDeliveryError(
      502,
      "email_provider_unreachable",
      "Unable to reach the email provider right now. Please try again later.",
    );
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new EmailDeliveryError(
        429,
        "email_provider_rate_limited",
        "Email provider rate limit reached. Please wait a moment and try again.",
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new EmailDeliveryError(
        503,
        "email_provider_auth_error",
        "Transactional email is temporarily unavailable due to provider configuration.",
      );
    }
    if (response.status >= 400 && response.status < 500) {
      throw new EmailDeliveryError(
        502,
        "email_provider_rejected",
        "The email provider could not accept this request. Please verify the recipient address and try again.",
      );
    }
    throw new EmailDeliveryError(
      502,
      "email_provider_error",
      "The email provider returned an error. Please try again later.",
    );
  }

  return {
    accepted: true,
    testMode,
    message: testMode
      ? "Test email request accepted by Brevo. Inbox delivery is not guaranteed until verified in the test inbox."
      : "Email request accepted by Brevo. Inbox delivery is not guaranteed until received by the recipient.",
  };
}
