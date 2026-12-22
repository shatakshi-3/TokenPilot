import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const PUBLIC_ID_REGEX = /^[A-Za-z0-9_-]{16,32}$/;
export const TOKEN_HASH_REGEX = /^[a-f0-9]{64}$/;
export const RAW_MANAGE_TOKEN_REGEX = /^[A-Za-z0-9_-]{16,256}$/;
export const MANAGE_COOKIE_PREFIX = "tp_mgr_";
export const MANAGE_COOKIE_MAX_AGE_SECONDS = 31_536_000; // 1 year

export function isValidPublicId(value: string): boolean {
  return PUBLIC_ID_REGEX.test(value);
}

/** 128-bit cryptographically random URL-safe identifier (22 base64url chars). */
export function generatePublicId(): string {
  return randomBytes(16).toString("base64url");
}

/** 256-bit cryptographically random report-management token (43 base64url chars). */
export function generateManageToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 hex digest suitable for high-entropy CSPRNG tokens (never raw plaintext stored). */
export function hashManageToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

/** Constant-time verification of a raw cookie token against a stored SHA-256 hex hash. */
export function verifyManageToken(
  rawToken: string | null | undefined,
  storedHashHex: string | null | undefined,
): boolean {
  if (!rawToken || !storedHashHex) return false;
  if (!RAW_MANAGE_TOKEN_REGEX.test(rawToken)) return false;
  if (!TOKEN_HASH_REGEX.test(storedHashHex)) return false;

  const candidateBuf = Buffer.from(hashManageToken(rawToken), "hex");
  const expectedBuf = Buffer.from(storedHashHex, "hex");
  if (candidateBuf.length !== expectedBuf.length) return false;

  return timingSafeEqual(candidateBuf, expectedBuf);
}

export function getManageCookieName(publicId: string): string {
  if (!isValidPublicId(publicId)) {
    throw new Error("Invalid publicId format for cookie name.");
  }
  return `${MANAGE_COOKIE_PREFIX}${publicId}`;
}

export function getManageCookiePath(publicId: string): string {
  if (!isValidPublicId(publicId)) {
    throw new Error("Invalid publicId format for cookie path.");
  }
  return `/api/reports/${publicId}`;
}

export function shouldUseSecureCookie(siteUrl?: string): boolean {
  if (process.env.NODE_ENV === "production") return true;
  if (!siteUrl) return false;
  try {
    return new URL(siteUrl).protocol === "https:";
  } catch {
    return true;
  }
}

export function buildManageCookieHeader(
  publicId: string,
  rawToken: string,
  options?: { secure?: boolean; maxAge?: number },
): string {
  const name = getManageCookieName(publicId);
  const path = getManageCookiePath(publicId);
  const secure = options?.secure ?? shouldUseSecureCookie();
  const maxAge = options?.maxAge ?? MANAGE_COOKIE_MAX_AGE_SECONDS;

  const parts = [
    `${name}=${rawToken}`,
    "HttpOnly",
    "SameSite=Lax",
    `Path=${path}`,
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearManageCookieHeader(
  publicId: string,
  options?: { secure?: boolean },
): string {
  const name = getManageCookieName(publicId);
  const path = getManageCookiePath(publicId);
  const secure = options?.secure ?? shouldUseSecureCookie();

  const parts = [
    `${name}=`,
    "HttpOnly",
    "SameSite=Lax",
    `Path=${path}`,
    "Max-Age=0",
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

/** Extracts ONLY the scoped management token for the requested publicId; never logs values. */
export function readManageTokenFromRequest(
  request: Request,
  publicId: string,
): string | null {
  if (!isValidPublicId(publicId)) return null;
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const targetName = getManageCookieName(publicId);
  const pairs = cookieHeader.split(";");
  let matchedValue: string | null = null;
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key !== targetName) continue;
    // Fail closed on duplicate cookie names (cookie-tossing protection).
    if (matchedValue !== null) return null;
    const value = pair.slice(eqIndex + 1).trim();
    if (!RAW_MANAGE_TOKEN_REGEX.test(value)) return null;
    matchedValue = value;
  }
  return matchedValue;
}
