/**
 * Best-effort sliding-window in-memory IP rate limiter.
 *
 * NOTE: On serverless platforms (e.g., Vercel Hobby), each warm function instance
 * keeps its own memory map — so this is best-effort protection, NOT globally strict
 * across cold starts or edge regions. Avoids paid Redis under the ₹0 budget.
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxEntries: number;

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    maxEntries = 1000,
  ) {
    this.maxEntries = maxEntries;
  }

  check(key: string, nowMs: number = Date.now()): RateLimitResult {
    const windowStart = nowMs - this.windowMs;
    const existing = (this.hits.get(key) ?? []).filter((ts) => ts > windowStart);

    if (existing.length >= this.maxRequests) {
      const oldestInWindow = existing[0] ?? nowMs;
      const retryAfterMs = Math.max(1000, oldestInWindow + this.windowMs - nowMs);
      this.hits.set(key, existing);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    existing.push(nowMs);
    this.hits.set(key, existing);
    this.pruneIfNeeded(windowStart);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - existing.length),
      retryAfterSeconds: 0,
    };
  }

  private pruneIfNeeded(windowStart: number): void {
    if (this.hits.size <= this.maxEntries) return;
    for (const [k, timestamps] of this.hits.entries()) {
      const active = timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        this.hits.delete(k);
      } else {
        this.hits.set(k, active);
      }
      if (this.hits.size <= this.maxEntries) break;
    }
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}
