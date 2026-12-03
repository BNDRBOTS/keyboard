// Small in-memory fixed-window rate limiter for the chat API.
// Suitable for a single Railway instance; swap for Redis when scaling horizontally.

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __retrotermRateLimitBuckets?: Map<string, Bucket>;
};

const buckets =
  globalForRateLimit.__retrotermRateLimitBuckets ?? new Map<string, Bucket>();

if (process.env.NODE_ENV !== "production") {
  globalForRateLimit.__retrotermRateLimitBuckets = buckets;
}

function configuredLimit(): number {
  const parsed = Number.parseInt(process.env.RATE_LIMIT_MAX ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

export function rateLimit(
  key: string,
  options: { limit?: number; windowMs?: number; now?: number } = {},
): RateLimitResult {
  const limit = options.limit ?? configuredLimit();
  const windowMs = options.windowMs ?? 60_000;
  const now = options.now ?? Date.now();

  // Opportunistic cleanup so the map cannot grow without bound.
  if (buckets.size > 5_000) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: 0,
  };
}

/** Test helper: clears all buckets. */
export function resetRateLimit(): void {
  buckets.clear();
}