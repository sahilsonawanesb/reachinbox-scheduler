import { redis } from "@/queue/connection";
import { env } from "@/config/env";

/**
 * Returns the Redis key for the current UTC hour window, e.g. "2026-08-30T14"
 * so all workers/instances agree on the same window boundary without clock skew issues
 * (as long as their system clocks are roughly in sync, which is a reasonable assumption).
 */
function hourWindowKey(date: Date): string {
  return date.toISOString().slice(0, 13); // "YYYY-MM-DDTHH"
}

export function startOfNextHour(date: Date): Date {
  const next = new Date(date);
  next.setUTCMinutes(0, 0, 0);
  next.setUTCHours(next.getUTCHours() + 1);
  return next;
}

interface RateLimitCheckResult {
  allowed: boolean;
  senderCount: number;
  globalCount: number;
}

/**
 * Atomically increments both the per-sender and global counters for the
 * current hour window and reports whether the send is allowed.
 *
 * Uses a Lua script via MULTI so the increment + limit check is atomic across
 * concurrent workers - no race where two workers both read "count=49" and
 * both proceed, blowing past the cap.
 */
export async function tryConsumeRateLimit(
  senderId: string,
  senderMaxPerHour: number,
  now: Date = new Date()
): Promise<RateLimitCheckResult> {
  const window = hourWindowKey(now);
  const senderKey = `ratelimit:sender:${senderId}:${window}`;
  const globalKey = `ratelimit:global:${window}`;

  // Lua script: increment both counters, then decide if this increment should
  // "count" (i.e. only commit the increment if under the limit). We increment
  // first then check, and roll back (DECR) if over limit, to keep this a single
  // round trip and avoid TOCTOU races between multiple worker processes.
  const script = `
    local senderCount = redis.call("INCR", KEYS[1])
    if senderCount == 1 then redis.call("EXPIRE", KEYS[1], 3700) end
    local globalCount = redis.call("INCR", KEYS[2])
    if globalCount == 1 then redis.call("EXPIRE", KEYS[2], 3700) end

    if senderCount > tonumber(ARGV[1]) or globalCount > tonumber(ARGV[2]) then
      redis.call("DECR", KEYS[1])
      redis.call("DECR", KEYS[2])
      return {0, senderCount - 1, globalCount - 1}
    end
    return {1, senderCount, globalCount}
  `;

  const result = (await redis.eval(
    script,
    2,
    senderKey,
    globalKey,
    senderMaxPerHour,
    env.MAX_EMAILS_PER_HOUR_GLOBAL
  )) as [number, number, number];

  return {
    allowed: result[0] === 1,
    senderCount: result[1],
    globalCount: result[2],
  };
}
