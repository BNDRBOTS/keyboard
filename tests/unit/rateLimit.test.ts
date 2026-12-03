import assert from "node:assert/strict";
import { test } from "node:test";
import { rateLimit, resetRateLimit } from "../../src/lib/rateLimit";

test("fixed window allows up to the limit then blocks with retry-after", () => {
  resetRateLimit();
  const now = 1_000_000;
  const first = rateLimit("ip-a", { limit: 2, windowMs: 60_000, now });
  assert.deepEqual(first, { allowed: true, remaining: 1, retryAfterSeconds: 0 });
  const second = rateLimit("ip-a", { limit: 2, windowMs: 60_000, now: now + 1 });
  assert.deepEqual(second, { allowed: true, remaining: 0, retryAfterSeconds: 0 });
  const third = rateLimit("ip-a", { limit: 2, windowMs: 60_000, now: now + 2 });
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);
  assert.equal(third.retryAfterSeconds, 60);
});

test("windows reset and keys are isolated", () => {
  resetRateLimit();
  const now = 5_000_000;
  rateLimit("ip-a", { limit: 1, windowMs: 10_000, now });
  assert.equal(rateLimit("ip-a", { limit: 1, windowMs: 10_000, now }).allowed, false);
  assert.equal(rateLimit("ip-b", { limit: 1, windowMs: 10_000, now }).allowed, true);
  assert.equal(
    rateLimit("ip-a", { limit: 1, windowMs: 10_000, now: now + 10_000 }).allowed,
    true,
  );
});